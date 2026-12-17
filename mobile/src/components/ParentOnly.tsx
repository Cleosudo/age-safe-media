import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ParentPasswordForm } from './ParentPasswordForm';
import { Button } from './ui';
import { type LockMode, useParentLock } from '../contexts/ParentLockContext';
import { colors, layout, radius, shadows, spacing, text } from '../theme/tokens';

/**
 * Wraps a screen that only a parent should see (Settings, Insights, profile management).
 * While the device is in "child mode" it shows a password prompt instead of the screen.
 */
export function ParentOnly({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { unlocked, probe } = useParentLock();
  const [mode, setMode] = useState<LockMode | null>(null);

  useEffect(() => {
    if (unlocked) return;
    let cancelled = false;
    setMode(null);
    void probe().then((next) => {
      if (!cancelled) setMode(next);
    });
    return () => {
      cancelled = true;
    };
  }, [unlocked, probe]);

  if (unlocked || mode === 'off') return <>{children}</>;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.xl }]}>
      <View style={styles.card}>
        <View style={styles.badge}>
          <Text style={{ fontSize: 30 }}>🔒</Text>
        </View>
        <Text style={text.h1}>Parents only</Text>
        {mode === null ? (
          <ActivityIndicator color={colors.mint600} style={{ marginVertical: spacing.lg }} />
        ) : (
          <ParentPasswordForm mode={mode} onDone={() => undefined} />
        )}
        <Button label="Back to chat" variant="ghost" icon="chatbubbles-outline" onPress={() => router.replace('/(tabs)')} fullWidth />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas, alignItems: 'center', paddingHorizontal: layout.screenPadding },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.xl,
    gap: spacing.md,
    alignItems: 'stretch',
    ...shadows.card,
  },
  badge: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.mint100,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
