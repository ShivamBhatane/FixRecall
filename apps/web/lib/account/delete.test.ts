import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import { SupabaseAdminConfigError } from '@/lib/supabase/config';

import { AccountDeletionError, createSupabaseAccountDeleter } from './delete';

function fakeClient(deleteUser: ReturnType<typeof vi.fn>): SupabaseClient {
  return { auth: { admin: { deleteUser } } } as unknown as SupabaseClient;
}

describe('createSupabaseAccountDeleter', () => {
  it('deletes the given user through the admin API', async () => {
    const deleteUser = vi.fn(async () => ({ data: { user: null }, error: null }));
    const createAdmin = vi.fn(() => fakeClient(deleteUser));
    const deleter = createSupabaseAccountDeleter(createAdmin);

    await deleter.deleteUser('user-a');

    expect(createAdmin).toHaveBeenCalledTimes(1);
    expect(deleteUser).toHaveBeenCalledWith('user-a');
  });

  it('wraps admin API errors in AccountDeletionError', async () => {
    const deleteUser = vi.fn(async () => ({
      data: { user: null },
      error: { message: 'User not found' },
    }));
    const deleter = createSupabaseAccountDeleter(() => fakeClient(deleteUser));

    await expect(deleter.deleteUser('user-a')).rejects.toBeInstanceOf(AccountDeletionError);
  });

  it('propagates missing admin configuration', async () => {
    const deleter = createSupabaseAccountDeleter(() => {
      throw new SupabaseAdminConfigError();
    });

    await expect(deleter.deleteUser('user-a')).rejects.toBeInstanceOf(SupabaseAdminConfigError);
  });
});
