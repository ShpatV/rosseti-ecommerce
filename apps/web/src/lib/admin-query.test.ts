import { areasChangedBy } from './admin-query';

describe('which cached admin areas a save changes', () => {
  it('maps each endpoint to everything that shows its data', () => {
    expect(areasChangedBy('/v1/admin/products/p1')).toEqual(
      expect.arrayContaining(['products', 'inventory', 'operations']),
    );
    expect(areasChangedBy('/v1/admin/orders/o1/status')).toEqual(
      expect.arrayContaining(['orders', 'operations', 'sales', 'customers', 'loyalty']),
    );
    expect(areasChangedBy('/v1/admin/variants/v1/adjust')).toEqual(
      expect.arrayContaining(['inventory', 'products', 'operations', 'alerts']),
    );
    expect(areasChangedBy('/v1/admin/categories/c1')).toEqual(
      expect.arrayContaining(['categories', 'products']),
    );
    expect(areasChangedBy('/v1/admin/staff/s1')).toEqual(['team']);
  });

  it('changes nothing for endpoints with no cached list', () => {
    expect(areasChangedBy('/v1/admin/auth/logout')).toEqual([]);
  });
});

describe('after an admin save', () => {
  it('marks other screens stale without refetching the screen that saved', async () => {
    const { adminQueryClient, adminKeys } = await import('./admin-query');
    const { QueryObserver } = await import('@tanstack/react-query');
    const client = adminQueryClient();
    const onScreen = vi.fn().mockResolvedValue([{ id: 'p1' }]);
    const observer = new QueryObserver(client, {
      queryKey: adminKeys.promotions,
      queryFn: onScreen,
      staleTime: Infinity,
    });
    const unsubscribe = observer.subscribe(() => undefined);
    await vi.waitFor(() => expect(onScreen).toHaveBeenCalledTimes(1));
    client.setQueryData(adminKeys.orders('group=open'), { items: [] });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { adminApi } = await import('./admin-api');
    await adminApi.updatePromotion('p1', 1, { active: false }).catch(() => undefined);
    await adminApi.changeOrderStatus('o1', 'SHIPPED').catch(() => undefined);

    expect(onScreen).toHaveBeenCalledTimes(1);
    expect(client.getQueryState(adminKeys.orders('group=open'))?.isInvalidated).toBe(true);
    unsubscribe();
    vi.unstubAllGlobals();
  });
});
