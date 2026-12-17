import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { ParentPasswordForm } from '../components/ParentPasswordForm';
import { Sheet } from '../components/ui';
import { accountApi } from '../services/account';
import { ApiError } from '../services/api';
import { useAuth } from './AuthContext';
import { useChildren } from './ChildrenContext';

/** How long a parent stays unlocked after typing the password, and right after signing in. */
const VERIFIED_UNLOCK_MS = 3 * 60 * 1000;
const SIGN_IN_UNLOCK_MS = 10 * 60 * 1000;

export type LockMode = 'verify' | 'set' | 'off';

interface ParentLockValue {
  /** True while the parent has proved who they are (so the device is not in "child mode"). */
  unlocked: boolean;
  /** True once a profile has been picked since the app was opened or the parent signed in. */
  profileChosen: boolean;
  /** Checks whether the server has a parent password: ask for it, set it, or "off" if the server cannot do it. */
  probe: () => Promise<LockMode>;
  /** Resolves true when the parent is unlocked (asks for the password if they are not). */
  requireParent: () => Promise<boolean>;
  /** Switch the active child profile; asks the parent's password first unless it is the same profile. */
  switchProfile: (childId: string) => Promise<boolean>;
  /** Hand the device to the child: make sure a parent password exists, lock, and remember a profile was chosen. */
  handOff: () => Promise<boolean>;
  /** Called after signing in: the parent is present, so do not ask for the password straight away. */
  unlockSilently: () => void;
  /** Called by the password form after the server accepted (or saved) the password. */
  grantUnlock: () => void;
  lockNow: () => void;
}

const ParentLockContext = createContext<ParentLockValue | undefined>(undefined);

export function ParentLockProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const { activeChildId, setActiveChild } = useChildren();
  const [unlockedUntil, setUnlockedUntil] = useState<number | null>(null);
  const [profileChosen, setProfileChosen] = useState(false);
  const [dialog, setDialog] = useState<{ mode: 'verify' | 'set' } | null>(null);
  const pending = useRef<((ok: boolean) => void) | null>(null);

  const unlocked = unlockedUntil !== null;

  // relock automatically after the unlock window
  useEffect(() => {
    if (unlockedUntil === null) return;
    const wait = Math.max(0, unlockedUntil - Date.now());
    const timer = setTimeout(() => setUnlockedUntil(null), wait);
    return () => clearTimeout(timer);
  }, [unlockedUntil]);

  // signing out resets everything
  useEffect(() => {
    if (!session) {
      setUnlockedUntil(null);
      setProfileChosen(false);
    }
  }, [session]);

  const grantUnlock = useCallback(() => setUnlockedUntil(Date.now() + VERIFIED_UNLOCK_MS), []);
  const unlockSilently = useCallback(() => setUnlockedUntil(Date.now() + SIGN_IN_UNLOCK_MS), []);
  const lockNow = useCallback(() => setUnlockedUntil(null), []);

  const probe = useCallback(async (): Promise<LockMode> => {
    try {
      const status = await accountApi.lockStatus();
      return status.lock_set ? 'verify' : 'set';
    } catch (err) {
      // an older backend without the lock endpoints: do not lock anyone out of their own app
      if (err instanceof ApiError && err.status === 404) return 'off';
      return 'verify';
    }
  }, []);

  const openDialog = useCallback(
    (mode: 'verify' | 'set') =>
      new Promise<boolean>((resolve) => {
        pending.current?.(false);
        pending.current = resolve;
        setDialog({ mode });
      }),
    [],
  );

  const closeDialog = useCallback((ok: boolean) => {
    setDialog(null);
    const resolve = pending.current;
    pending.current = null;
    resolve?.(ok);
  }, []);

  const requireParent = useCallback(async () => {
    if (unlocked) return true;
    const mode = await probe();
    if (mode === 'off') return true;
    return openDialog(mode);
  }, [unlocked, probe, openDialog]);

  const switchProfile = useCallback(
    async (childId: string) => {
      if (childId === activeChildId) return true;
      if (!(await requireParent())) return false;
      await setActiveChild(childId);
      return true;
    },
    [activeChildId, requireParent, setActiveChild],
  );

  const handOff = useCallback(async () => {
    const mode = await probe();
    if (mode === 'set' && !(await openDialog('set'))) return false;
    setUnlockedUntil(null);
    setProfileChosen(true);
    return true;
  }, [probe, openDialog]);

  const value = useMemo<ParentLockValue>(
    () => ({ unlocked, profileChosen, probe, requireParent, switchProfile, handOff, unlockSilently, grantUnlock, lockNow }),
    [unlocked, profileChosen, probe, requireParent, switchProfile, handOff, unlockSilently, grantUnlock, lockNow],
  );

  return (
    <ParentLockContext.Provider value={value}>
      {children}
      <Sheet
        visible={dialog !== null}
        onClose={() => closeDialog(false)}
        title={dialog?.mode === 'set' ? 'Create a parent password' : 'Parent password'}
      >
        {dialog ? (
          <ParentPasswordForm
            key={dialog.mode}
            mode={dialog.mode}
            onDone={() => closeDialog(true)}
            onCancel={() => closeDialog(false)}
          />
        ) : null}
      </Sheet>
    </ParentLockContext.Provider>
  );
}

export function useParentLock(): ParentLockValue {
  const context = useContext(ParentLockContext);
  if (!context) throw new Error('useParentLock must be used inside <ParentLockProvider>');
  return context;
}
