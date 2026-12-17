import { api } from './api';
import type { AccountPayload, ServerConfig } from '../types/api';

export interface LockStatus {
  lock_set: boolean;
}

export interface LockVerifyResult {
  verified: boolean;
  lock_set: boolean;
}

export const accountApi = {
  me: () => api.get<AccountPayload>('/account/me'),
  register: () => api.post<AccountPayload>('/account/register'),
  updateProfile: (displayName: string) =>
    api.patch<AccountPayload>('/account/me', { display_name: displayName }),
  config: () => api.get<ServerConfig>('/config'),
  /** Parent lock: the password a parent re-enters before a child's device can switch profile or open settings. */
  lockStatus: () => api.get<LockStatus>('/account/lock'),
  setLock: (password: string, currentPassword?: string) =>
    api.put<LockStatus>('/account/lock', { password, current_password: currentPassword }),
  verifyLock: (password: string) => api.post<LockVerifyResult>('/account/lock/verify', { password }),
};
