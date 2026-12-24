import React, { createContext, useCallback, useContext, useState } from 'react';
import { useAuth } from './AuthContext';

export interface AuthPromptOptions {
  actionLabel?: string;
  message?: string;
  initialMode?: 'login' | 'register';
  confirmAfterAuth?: boolean;
  pendingAction?: () => void | Promise<void>;
}

interface PendingAuthRequest {
  actionLabel: string;
  message: string;
  initialMode: 'login' | 'register';
  confirmAfterAuth: boolean;
  pendingAction?: () => void | Promise<void>;
}

interface GuestAuthContextValue {
  isGuest: boolean;
  modalOpen: boolean;
  pendingRequest: PendingAuthRequest | null;
  confirmDialog: { actionLabel: string; onConfirm: () => void | Promise<void> } | null;
  requireAuth: (options?: AuthPromptOptions) => boolean;
  openAuthModal: (mode?: 'login' | 'register', message?: string) => void;
  closeAuthModal: () => void;
  completeAuthAndResume: () => void;
  dismissConfirmDialog: () => void;
  executeConfirmedAction: () => Promise<void>;
}

const GuestAuthContext = createContext<GuestAuthContextValue | null>(null);

export function GuestAuthProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const isGuest = !user;

  const [pendingRequest, setPendingRequest] = useState<PendingAuthRequest | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    actionLabel: string;
    onConfirm: () => void | Promise<void>;
  } | null>(null);

  const openAuthModal = useCallback(
    (mode: 'login' | 'register' = 'login', message?: string) => {
      setPendingRequest({
        actionLabel: mode === 'register' ? 'Create Workspace' : 'Sign In',
        message: message ?? 'Create a free account or sign in to use this feature and save your work.',
        initialMode: mode,
        confirmAfterAuth: false,
      });
      setModalOpen(true);
    },
    [],
  );

  const requireAuth = useCallback(
    (options: AuthPromptOptions = {}) => {
      if (!isGuest) {
        if (options.pendingAction) {
          void options.pendingAction();
        }
        return true;
      }

      setPendingRequest({
        actionLabel: options.actionLabel ?? 'Continue',
        message:
          options.message ??
          'Create a free account or sign in to use this feature and save your work.',
        initialMode: options.initialMode ?? 'login',
        confirmAfterAuth: Boolean(options.confirmAfterAuth),
        pendingAction: options.pendingAction,
      });
      setModalOpen(true);
      return false;
    },
    [isGuest],
  );

  const closeAuthModal = useCallback(() => {
    setModalOpen(false);
    setPendingRequest(null);
  }, []);

  const completeAuthAndResume = useCallback(() => {
    const req = pendingRequest;
    setModalOpen(false);
    setPendingRequest(null);

    if (req?.pendingAction) {
      if (req.confirmAfterAuth) {
        setConfirmDialog({
          actionLabel: req.actionLabel,
          onConfirm: req.pendingAction,
        });
      } else {
        void req.pendingAction();
      }
    }
  }, [pendingRequest]);

  const dismissConfirmDialog = useCallback(() => {
    setConfirmDialog(null);
  }, []);

  const executeConfirmedAction = useCallback(async () => {
    if (!confirmDialog) return;
    const fn = confirmDialog.onConfirm;
    setConfirmDialog(null);
    await fn();
  }, [confirmDialog]);

  return (
    <GuestAuthContext.Provider
      value={{
        isGuest,
        modalOpen,
        pendingRequest,
        confirmDialog,
        requireAuth,
        openAuthModal,
        closeAuthModal,
        completeAuthAndResume,
        dismissConfirmDialog,
        executeConfirmedAction,
      }}
    >
      {children}
    </GuestAuthContext.Provider>
  );
}

export function useRequireAuth() {
  const ctx = useContext(GuestAuthContext);
  if (!ctx) throw new Error('useRequireAuth must be used inside GuestAuthProvider');
  return ctx;
}

export function ProtectedAction({
  message,
  actionLabel,
  confirmAfterAuth = false,
  children,
}: {
  message: string;
  actionLabel?: string;
  confirmAfterAuth?: boolean;
  children: React.ReactNode;
}) {
  const { isGuest, requireAuth } = useRequireAuth();

  return (
    <div
      className="inline-flex"
      onClickCapture={(e) => {
        if (!isGuest) return;
        e.preventDefault();
        e.stopPropagation();
        requireAuth({ message, actionLabel, confirmAfterAuth });
      }}
    >
      {children}
    </div>
  );
}
