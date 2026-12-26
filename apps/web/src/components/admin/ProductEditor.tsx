'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Select } from '@/components/ui/Select';
import { ApiError, isStaleEdit } from '@/lib/api';
import {
  adminApi,
  type AdminCategory,
  type AdminProduct,
  type AdminVariant,
  type ProductStatus,
} from '@/lib/admin-api';
import { centsToInput, parsePriceInput, slugify, toLocalInput } from '@/lib/admin-forms';
import { useStaff } from './AdminShell';
import { FitFields, fitBody, NO_FIT } from './FitFields';
import { LookPicker, type LookItem } from './LookPicker';
import { NO_SALE, saleBody, SaleFields } from './SaleFields';
import { ImageManager, type ImageItem } from './ImageManager';
import { AdminForm } from './AdminForm';
import { ConfirmButton } from './ConfirmButton';
import { FormFooter, Message } from './Message';
import { notify } from './Toaster';
import feedback from './Feedback.module.css';
import styles from './admin.module.css';
import { DetailSkeleton } from './TableSkeleton';
import { adminKeys, adminQueryClient } from '@/lib/admin-query';

const message = (err: unknown) =>
  err instanceof ApiError
    ? err.code === 'CONFLICT'
      ? 'That slug or SKU is already used.'
      : err.message
    : 'Something went wrong.';

/** Create (no id) or edit a product: details, images, variants and stock. */
export function ProductEditor({ id }: { id?: string }) {
  const router = useRouter();
  const staff = useStaff();
  const [product, setProduct] = useState<AdminProduct>();
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [price, setPrice] = useState('');
  const [status, setStatus] = useState<ProductStatus>('DRAFT');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [details, setDetails] = useState('');
  const [nameSq, setNameSq] = useState('');
  const [descriptionSq, setDescriptionSq] = useState('');
  const [detailsSq, setDetailsSq] = useState('');
  const [sale, setSale] = useState(NO_SALE);
  const [fit, setFit] = useState(NO_FIT);
  const [look, setLook] = useState<LookItem[]>([]);
  const [images, setImages] = useState<ImageItem[]>([]);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState<string>();
  const [stale, setStale] = useState(false);

  useEffect(() => {
    adminQueryClient()
      .fetchQuery({ queryKey: adminKeys.categories, queryFn: adminApi.listCategories })
      .then(setCategories)
      .catch(() => undefined);
    load();
  }, [id]);

  function load() {
    if (!id) return;
    setStale(false);
    setError(undefined);
    adminApi.getProduct(id).then((p) => {
      setProduct(p);
      setName(p.name);
      setSlug(p.slug);
      setSlugTouched(true);
      setPrice(centsToInput(p.priceCents));
      setStatus(p.status);
      setCategoryId(p.category?.id ?? '');
      setDescription(p.description ?? '');
      setDetails(p.details ?? '');
      setNameSq(p.nameSq ?? '');
      setDescriptionSq(p.descriptionSq ?? '');
      setDetailsSq(p.detailsSq ?? '');
      setSale({
        price: p.salePriceCents === null ? '' : centsToInput(p.salePriceCents),
        startsAt: toLocalInput(p.saleStartsAt),
        endsAt: toLocalInput(p.saleEndsAt),
      });
      setFit({
        fit: p.fit ?? '',
        height: p.modelHeightCm ? String(p.modelHeightCm) : '',
        size: p.modelSize ?? '',
      });
      setLook(p.look);
      setImages(p.images.map(({ url, alt, color }) => ({ url, alt, color })));
    });
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    setSaved(undefined);
    const priceCents = parsePriceInput(price);
    if (priceCents === null) return setError('Enter a price like 24,90');
    const saleFields = saleBody(sale, priceCents);
    if (typeof saleFields === 'string') return setError(saleFields);
    const fitFields = fitBody(fit);
    if (typeof fitFields === 'string') return setError(fitFields);
    const body = {
      name: name.trim(),
      slug,
      priceCents,
      ...saleFields,
      ...fitFields,
      lookIds: look.map((l) => l.id),
      status,
      categoryId: categoryId || null,
      description: description.trim() || (id ? null : undefined),
      details: details.trim() || (id ? null : undefined),
      // Blank Albanian copy is null: the storefront shows the English text instead.
      nameSq: nameSq.trim() || null,
      descriptionSq: descriptionSq.trim() || null,
      detailsSq: detailsSq.trim() || null,
      images: images.map((i) => ({
        url: i.url,
        alt: i.alt.trim() || name.trim(),
        color: i.color ?? null,
      })),
    };
    try {
      if (id) {
        setProduct(await adminApi.updateProduct(id, product!.version, body));
        setSaved('Saved');
      } else {
        const created = await adminApi.createProduct(body);
        notify('Product created. Add its sizes and stock next.');
        router.replace(`/admin/products/${created.id}`);
      }
    } catch (err) {
      if (isStaleEdit(err)) {
        setStale(true);
        setError('Someone else saved this product while you were editing.');
      } else {
        setError(message(err));
      }
    }
  }

  async function onArchive() {
    if (!id) return;
    try {
      await adminApi.archiveProduct(id);
      notify(`${name.trim()} archived.`);
      router.replace('/admin/products');
    } catch (err) {
      setError(message(err));
    }
  }

  if (id && !product) return <DetailSkeleton cards={3} />;

  return (
    <div className={styles.appear}>
      <AdminForm
        onEdit={() => {
          setError(undefined);
          setSaved(undefined);
        }}
        className={styles.editor}
        onSubmit={onSave}
      >
        <div className={styles.editorSide}>
          <section className={styles.card}>
            <h2>Details</h2>
            <label className={styles.field}>
              <span>Name</span>
              <input
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slugTouched) setSlug(slugify(e.target.value));
                }}
              />
            </label>
            <label className={styles.field}>
              <span>Description</span>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
              <small className={styles.muted}>
                Two or three sentences: what it is, how it fits, and what to wear it with.
              </small>
            </label>
            <label className={styles.field}>
              <span>Fabric &amp; care</span>
              <textarea
                value={details}
                maxLength={3000}
                rows={4}
                placeholder={'- 100% wool\n- Dry clean only'}
                onChange={(e) => setDetails(e.target.value)}
              />
              <small className={styles.muted}>One point per line, starting with “- ”.</small>
            </label>
          </section>
          <section className={styles.card}>
            <ImageManager
              images={images}
              defaultAlt={name.trim()}
              colors={[...new Set(product?.variants.map((v) => v.color))]}
              onChange={setImages}
            />
          </section>
          <FitFields value={fit} onChange={setFit} />
          <LookPicker productId={id} items={look} onChange={setLook} />
          <section className={styles.card}>
            <h2>Albanian (shown on /sq)</h2>
            <small className={styles.muted}>
              Leave a field empty to show the English text on the Albanian site.
            </small>
            <label className={styles.field}>
              <span>Name (Albanian)</span>
              <input
                value={nameSq}
                maxLength={200}
                placeholder={name}
                onChange={(e) => setNameSq(e.target.value)}
              />
            </label>
            <label className={styles.field}>
              <span>Description (Albanian)</span>
              <textarea
                value={descriptionSq}
                maxLength={5000}
                onChange={(e) => setDescriptionSq(e.target.value)}
              />
            </label>
            <label className={styles.field}>
              <span>Fabric &amp; care (Albanian)</span>
              <textarea
                value={detailsSq}
                maxLength={3000}
                rows={4}
                placeholder={'- 100% lesh\n- Vetëm pastrim kimik'}
                onChange={(e) => setDetailsSq(e.target.value)}
              />
            </label>
          </section>
        </div>
        <div className={styles.editorSide}>
          <section className={styles.card}>
            <h2>Price and status</h2>
            <label className={styles.field}>
              <span>Price (€)</span>
              <input
                required
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </label>
            <SaleFields regular={price} value={sale} onChange={setSale} />
            <label className={styles.field}>
              <span>Status</span>
              <Select
                value={status}
                onValueChange={setStatus}
                options={[
                  { value: 'DRAFT', label: 'Draft (hidden)' },
                  { value: 'ACTIVE', label: 'Active (in the shop)' },
                  { value: 'ARCHIVED', label: 'Archived' },
                ]}
              />
            </label>
            <label className={styles.field}>
              <span>Category</span>
              <Select
                value={categoryId}
                onValueChange={setCategoryId}
                options={[
                  { value: '', label: 'None' },
                  ...categories.map((c) => ({
                    value: c.id,
                    label: `${c.parentId ? '— ' : ''}${c.name}`,
                  })),
                ]}
              />
            </label>
            <label className={styles.field}>
              <span>URL slug</span>
              <input
                required
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(slugify(e.target.value));
                }}
              />
            </label>
            <FormFooter
              error={
                error && (
                  <>
                    {error}{' '}
                    {stale && (
                      <button type="button" className={styles.secondary} onClick={load}>
                        Load their version
                      </button>
                    )}
                  </>
                )
              }
              success={saved}
            >
              <button type="submit" className={styles.primary}>
                {id ? 'Save changes' : 'Create product'}
              </button>
              {id && staff?.role === 'ADMIN' && status !== 'ARCHIVED' && (
                <ConfirmButton
                  title={`Archive ${name}?`}
                  text="It leaves the shop. Past orders keep it, and you can set it back to Active later."
                  confirm="Yes, archive"
                  onConfirm={onArchive}
                >
                  Archive
                </ConfirmButton>
              )}
            </FormFooter>
          </section>
        </div>
      </AdminForm>

      {product && (
        <VariantsCard
          productId={product.id}
          variants={product.variants}
          onChange={(variants) => setProduct({ ...product, variants })}
        />
      )}
    </div>
  );
}

function VariantsCard(props: {
  productId: string;
  variants: AdminVariant[];
  onChange: (v: AdminVariant[]) => void;
}) {
  const [error, setError] = useState<string>();

  async function onAdd(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const form = e.currentTarget;
    try {
      const v = await adminApi.addVariant(props.productId, {
        sku: String(f.get('sku')).trim(),
        size: String(f.get('size')).trim(),
        color: String(f.get('color')).trim(),
        stockQty: Number(f.get('stockQty') || 0),
      });
      props.onChange([...props.variants, v]);
      form.reset();
      setError(undefined);
    } catch (err) {
      setError(message(err));
    }
  }

  async function adjust(v: AdminVariant, delta: number, reason: string) {
    try {
      const updated = await adminApi.adjustStock(v.id, delta, reason);
      props.onChange(props.variants.map((x) => (x.id === v.id ? updated : x)));
      setError(undefined);
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'OUT_OF_STOCK'
          ? `Not enough stock for ${v.sku}.`
          : message(err),
      );
    }
  }

  return (
    <section className={styles.card}>
      <h2>Sizes, colors and stock</h2>
      <div className={styles.tableWrap}>
        <table className={`${styles.table} ${styles.stackTable}`}>
          <thead>
            <tr>
              <th>SKU</th>
              <th>Color</th>
              <th>Size</th>
              <th>Stock</th>
              <th>Adjust stock</th>
            </tr>
          </thead>
          <tbody>
            {props.variants.map((v) => (
              <tr key={v.id}>
                <td data-label="SKU">{v.sku}</td>
                <td data-label="Color">{v.color}</td>
                <td data-label="Size">{v.size}</td>
                <td data-label="Stock">
                  <span
                    className={`${styles.badge} ${v.stockQty === 0 ? styles.badgeOut : v.stockQty <= 3 ? styles.badgeLow : ''}`}
                  >
                    {v.stockQty}
                  </span>
                </td>
                <td data-label="Adjust stock" className={styles.wideCell}>
                  <StockAdjuster onSubmit={(delta, reason) => adjust(v, delta, reason)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <AdminForm
          onEdit={() => setError(undefined)}
          className={`${styles.toolbar} ${styles.rowForm}`}
          onSubmit={onAdd}
        >
          <label className={styles.field}>
            <span>SKU</span>
            <input name="sku" required />
          </label>
          <label className={styles.field}>
            <span>Color</span>
            <input name="color" required />
          </label>
          <label className={styles.field}>
            <span>Size</span>
            <input name="size" required />
          </label>
          <label className={styles.field}>
            <span>Stock</span>
            <input name="stockQty" type="number" min={0} defaultValue={0} />
          </label>
          <button type="submit" className={styles.secondary}>
            Add variant
          </button>
        </AdminForm>
        <Message className={feedback.footerMessage}>{error}</Message>
      </div>
    </section>
  );
}

function StockAdjuster({ onSubmit }: { onSubmit: (delta: number, reason: string) => void }) {
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('Restock');
  return (
    <form
      className={styles.inlineForm}
      onSubmit={(e) => {
        e.preventDefault();
        const n = Number(delta);
        if (!Number.isInteger(n) || n === 0) return;
        onSubmit(n, reason.trim() || 'Adjustment');
        setDelta('');
      }}
    >
      <input
        type="number"
        placeholder="+/-"
        aria-label="Change in stock"
        value={delta}
        onChange={(e) => setDelta(e.target.value)}
      />
      <Select
        aria-label="Reason"
        value={reason}
        onValueChange={setReason}
        options={['Restock', 'Return', 'Damaged', 'Recount'].map((r) => ({ value: r, label: r }))}
      />
      <button type="submit" className={`${styles.secondary} ${styles.small}`}>
        Apply
      </button>
    </form>
  );
}
