import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, TextField } from './ui';
import { useParentLock } from '../contexts/ParentLockContext';
import { accountApi } from '../services/account';
import { ApiError } from '../services/api';
import { colors, spacing, text } from '../theme/tokens';

/**
 * Asks the parent for their lock password.
 *  - mode "verify": the parent already has a lock password and re-enters it.
 *  - mode "set":    a new account has none yet, so the parent creates one (needed before handing over the device).
 */
export function ParentPasswordForm({
  mode,
  onDone,
  onCancel,
}: {
  mode: 'verify' | 'set';
  onDone: () => void;
  onCancel?: () => void;
}) {
  const { grantUnlock } = useParentLock();
  const [currentMode, setCurrentMode] = useState(mode);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (currentMode === 'set') {
      if (password.length < 6) return setError('Use at least 6 characters.');
      if (password !== confirm) return setError('The two passwords do not match.');
    } else if (!password) {
      return setError('Enter your parent password.');
    }
    setBusy(true);
    try {
      if (currentMode === 'set') {
        await accountApi.setLock(password);
        grantUnlock();
        onDone();
      } else {
        const result = await accountApi.verifyLock(password);
        if (!result.lock_set) {
          setCurrentMode('set');
          setPassword('');
          setError('No parent password is set yet. Create one now.');
        } else if (result.verified) {
          grantUnlock();
          onDone();
        } else {
          setError('That password is not right.');
          setPassword('');
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : (err as Error)?.message ?? 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.form}>
      <Text style={[text.small, { color: colors.muted }]}>
        {currentMode === 'set'
          ? 'Create a parent password. Children will need it to switch profiles or open settings.'
          : 'Enter the parent password to continue.'}
      </Text>
      <TextField
        label={currentMode === 'set' ? 'New parent password' : 'Parent password'}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        icon="lock-closed-outline"
        onSubmitEditing={currentMode === 'verify' ? () => void submit() : undefined}
        returnKeyType={currentMode === 'verify' ? 'go' : 'next'}
        error={currentMode === 'verify' ? error ?? undefined : undefined}
      />
      {currentMode === 'set' ? (
        <TextField
          label="Confirm password"
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          icon="lock-closed-outline"
          onSubmitEditing={() => void submit()}
          returnKeyType="go"
          error={error ?? undefined}
        />
      ) : null}
      <Button
        label={currentMode === 'set' ? 'Save password' : 'Unlock'}
        icon="lock-open-outline"
        onPress={() => void submit()}
        loading={busy}
        fullWidth
      />
      {onCancel ? <Button label="Cancel" variant="ghost" onPress={onCancel} fullWidth /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
});
