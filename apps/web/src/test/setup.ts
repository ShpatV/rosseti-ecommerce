import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => cleanup());

// Admin data cache: no retries in tests, and nothing carried between tests.
import { adminQueryClient } from '@/lib/admin-query';
adminQueryClient().setDefaultOptions({ queries: { retry: false, staleTime: 0, gcTime: 0 } });
afterEach(() => adminQueryClient().clear());
