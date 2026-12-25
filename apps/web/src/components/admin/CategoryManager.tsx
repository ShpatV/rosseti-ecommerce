'use client';

import { useState, type FormEvent } from 'react';
import { ApiError, isStaleEdit } from '@/lib/api';
import { adminApi, type AdminCategory } from '@/lib/admin-api';
import { slugify } from '@/lib/admin-forms';
import { adminKeys, invalidateAdmin, useAdminQuery } from '@/lib/admin-query';
import { IMAGE_SLOTS } from '@/lib/image-slots';
import { useStaff } from './AdminShell';
import { ImageSlotField } from './ImageSlotField';
import { AdminForm } from './AdminForm';
import { AnimatePresence } from 'motion/react';
import { Collapse, CollapseItem } from './Collapse';
import { ConfirmButton } from './ConfirmButton';
import { Message } from './Message';
import { notify } from './Toaster';
import feedback from './Feedback.module.css';
import styles from './admin.module.css';

export function CategoryManager() {
  const staff = useStaff();
  const { data: categories = [], isError } = useAdminQuery(
    adminKeys.categories,
    adminApi.listCategories,
  );
  const [actionError, setError] = useState<string>();
  const error = actionError ?? (isError ? 'Could not load categories.' : undefined);

  // Category names also show in product lists and the storefront menu.
  const reload = () => invalidateAdmin('categories', 'products');

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const name = String(f.get('name')).trim();
    const nameSq = String(f.get('nameSq') ?? '').trim();
    try {
      await adminApi.createCategory({
        name,
        nameSq: nameSq || null,
        slug: slugify(name),
        parentId: String(f.get('parentId')) || null,
        sortOrder: Number(f.get('sortOrder') || 0),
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

  async function onRename(c: AdminCategory, name: string, nameSq: string | null) {
    try {
      await adminApi.updateCategory(c.id, c.version, { name, nameSq });
    } catch (err) {
      notify(
        isStaleEdit(err)
          ? 'Someone else changed this category a moment ago. The list now shows their change.'
          : 'Could not rename the category.',
        'error',
      );
    }
    await reload();
  }

  async function onPhoto(c: AdminCategory, imageUrl: string | null) {
    try {
      await adminApi.updateCategory(c.id, c.version, { imageUrl });
    } catch (err) {
      notify(
        isStaleEdit(err)
          ? 'Someone else changed this category a moment ago. The list now shows their change.'
          : 'Could not save the photo.',
        'error',
      );
    }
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

  const roots = categories.filter((c) => !c.parentId);
  const childrenOf = (id: string) => categories.filter((c) => c.parentId === id);

  return (
    <>
      <AdminForm onEdit={() => setError(undefined)} className={styles.card} onSubmit={onCreate}>
        <h2>New category</h2>
        <div>
          <div className={`${styles.toolbar} ${styles.rowForm}`}>
            <label className={styles.field}>
              <span>Name (English)</span>
              <input name="name" required maxLength={100} />
            </label>
            <label className={styles.field}>
              <span>Name (Albanian)</span>
              <input name="nameSq" maxLength={100} placeholder="Optional" />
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
              <input
                name="sortOrder"
                type="number"
                min={0}
                defaultValue={0}
                style={{ width: 80 }}
              />
            </label>
            <button type="submit" className={styles.primary}>
              Add
            </button>
          </div>
          <Message className={feedback.footerMessage}>{error}</Message>
        </div>
      </AdminForm>
      <ul className={styles.card} style={{ listStyle: 'none' }}>
        <AnimatePresence initial={false}>
          {roots.map((c) => (
            <CollapseItem key={c.id}>
              <CategoryRow
                c={c}
                canDelete={staff?.role === 'ADMIN'}
                onRename={onRename}
                onDelete={onDelete}
                onPhoto={onPhoto}
              />
              <ul style={{ listStyle: 'none', paddingLeft: 'var(--space-6)' }}>
                <AnimatePresence initial={false}>
                  {childrenOf(c.id).map((child) => (
                    <CollapseItem key={child.id}>
                      <CategoryRow
                        c={child}
                        canDelete={staff?.role === 'ADMIN'}
                        onRename={onRename}
                        onDelete={onDelete}
                        onPhoto={onPhoto}
                      />
                    </CollapseItem>
                  ))}
                </AnimatePresence>
              </ul>
            </CollapseItem>
          ))}
        </AnimatePresence>
      </ul>
    </>
  );
}

function CategoryRow(props: {
  c: AdminCategory;
  canDelete: boolean;
  onRename: (c: AdminCategory, name: string, nameSq: string | null) => Promise<void>;
  onDelete: (c: AdminCategory) => Promise<void>;
  onPhoto: (c: AdminCategory, imageUrl: string | null) => Promise<void>;
}) {
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const editing = photo !== undefined;
  const [renaming, setRenaming] = useState(false);

  async function saveNames(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get('name')).trim();
    const nameSq = String(f.get('nameSq') ?? '').trim() || null;
    if (!name) return;
    if (name !== props.c.name || nameSq !== props.c.nameSq) {
      await props.onRename(props.c, name, nameSq);
    }
    setRenaming(false);
  }
  return (
    <>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 'var(--space-3)',
          alignItems: 'center',
          padding: 'var(--space-1) 0',
        }}
      >
        <span
          aria-hidden
          style={{
            width: 40,
            height: 50,
            background: props.c.imageUrl
              ? `var(--color-surface-muted) center / cover no-repeat url("${props.c.imageUrl.replace(/"/g, '%22')}")`
              : 'var(--color-surface-muted)',
          }}
        />
        <strong>{props.c.name}</strong>
        <span className={styles.muted} lang="sq">
          {props.c.nameSq ? `Shqip: ${props.c.nameSq}` : 'No Albanian name'}
        </span>
        <span className={styles.muted}>/{props.c.slug}</span>
        <button
          type="button"
          className={styles.secondary}
          aria-expanded={renaming}
          onClick={() => setRenaming((r) => !r)}
        >
          Edit names
        </button>
        <button
          type="button"
          className={styles.secondary}
          aria-expanded={editing}
          onClick={() => setPhoto(editing ? undefined : props.c.imageUrl)}
        >
          {props.c.imageUrl ? 'Change photo' : 'Add photo'}
        </button>
        {props.canDelete && (
          <ConfirmButton
            label={`Delete ${props.c.name}`}
            confirm="Yes, delete"
            onConfirm={() => props.onDelete(props.c)}
          >
            Delete
          </ConfirmButton>
        )}
      </div>
      <Collapse open={renaming}>
        <AdminForm
          className={`${styles.toolbar} ${styles.rowForm}`}
          style={{ margin: 'var(--space-2) 0 var(--space-4)' }}
          onSubmit={saveNames}
        >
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
          <button type="submit" className={styles.primary}>
            Save names
          </button>
          <button type="button" className={styles.secondary} onClick={() => setRenaming(false)}>
            Cancel
          </button>
        </AdminForm>
      </Collapse>
      <Collapse open={editing}>
        <div
          style={{
            display: 'grid',
            gap: 'var(--space-3)',
            margin: 'var(--space-2) 0 var(--space-4)',
          }}
        >
          <ImageSlotField
            slot={{ ...IMAGE_SLOTS.categoryTile, label: `${props.c.name}: homepage tile` }}
            value={photo ?? null}
            onChange={setPhoto}
          />
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primary}
              onClick={async () => {
                await props.onPhoto(props.c, photo ?? null);
                setPhoto(undefined);
              }}
            >
              Save photo
            </button>
            <button type="button" className={styles.secondary} onClick={() => setPhoto(undefined)}>
              Cancel
            </button>
          </div>
        </div>
      </Collapse>
    </>
  );
}
