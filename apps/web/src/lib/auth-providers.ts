import { api } from './api';

/** Which sign-in options the API has set up (cached 5 min). Down API: none. */
export const getAuthProviders = () =>
  api<{ google: boolean }>('/v1/auth/providers', {
    next: { revalidate: 300 },
  } as RequestInit).catch(() => ({ google: false }));
