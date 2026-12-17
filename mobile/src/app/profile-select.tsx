import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Button, EmptyState } from '@/components/ui';
import { useChildren } from '@/contexts/ChildrenContext';
import { useParentLock } from '@/contexts/ParentLockContext';
import { useToast } from '@/contexts/ToastContext';
import { colors, layout, radius, spacing, text } from '@/theme/tokens';

/**
 * "Who's reading?" – shown after sign-in and whenever the app is opened.
 * The parent signs in, picks a profile and hands the device over. Once a profile is chosen the device is
 * locked: switching to another profile (or opening Settings) needs the parent password.
 */
export default function ProfileSelectScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { children, activeChild, setActiveChild } = useChildren();
  const { unlocked, requireParent, handOff } = useParentLock();

  const choose = async (id: string, name: string) => {
    // the profile that is already active can be re-opened freely; any other needs the parent
    if (id !== activeChild?.id && !(await requireParent())) return;
    await setActiveChild(id);
    if (!(await handOff())) return;
    toast.show(`Now reading as ${name}`, 'success');
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.xl }]}>
      <View style={styles.header}>
        <Text style={text.display}>Who’s reading?</Text>
        <Text style={[text.body, styles.subtitle]}>
          {unlocked
            ? 'Pick a profile, then hand the device over.'
            : 'A parent password is needed to switch to another profile.'}
        </Text>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]} showsVerticalScrollIndicator={false}>
        {children.length === 0 ? (
          <EmptyState
            emoji="👶"
            title="No profiles yet"
            message="Create a profile to personalise recommendations."
            actionLabel="Create profile"
            onAction={() => router.replace('/children/new')}
          />
        ) : (
          <View style={styles.grid}>
            {children.map((child) => {
              const active = child.id === activeChild?.id;
              const locked = !unlocked && !active;
              return (
                <Pressable
                  key={child.id}
                  onPress={() => void choose(child.id, child.name)}
                  accessibilityRole="button"
                  accessibilityLabel={`Read as ${child.name}, age ${child.age}${locked ? ', needs the parent password' : ''}`}
                  style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}
                >
                  <View>
                    <Avatar emoji={child.avatar} size={104} ring={active} dimmed={locked} />
                    {locked ? (
                      <View style={styles.lockBadge}>
                        <Ionicons name="lock-closed" size={14} color={colors.white} />
                      </View>
                    ) : null}
                  </View>
                  <Text style={[text.h3, styles.name]} numberOfLines={1}>{child.name}</Text>
                  <Text style={[text.tiny, { color: colors.muted }]}>Age {child.age}</Text>
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => router.push('/children/new')}
              accessibilityRole="button"
              accessibilityLabel="Add a child profile"
              style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}
            >
              <View style={styles.addCircle}>
                <Ionicons name="add" size={42} color={colors.mint700} />
              </View>
              <Text style={[text.h3, styles.name]}>Add profile</Text>
              <Text style={[text.tiny, { color: colors.muted }]}>Parents only</Text>
            </Pressable>
          </View>
        )}

        <Button label="Manage profiles" variant="secondary" icon="settings-outline" onPress={() => router.push('/children')} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { alignItems: 'center', gap: spacing.xs, paddingHorizontal: layout.screenPadding, paddingBottom: spacing.lg },
  subtitle: { color: colors.muted, textAlign: 'center' },
  content: { padding: layout.screenPadding, gap: spacing.xl, alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.xl },
  tile: { width: 132, alignItems: 'center', gap: 4 },
  name: { marginTop: spacing.sm, maxWidth: 132 },
  lockBadge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.mint700,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.canvas,
  },
  addCircle: {
    width: 104,
    height: 104,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.mint300,
    backgroundColor: colors.mint50,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
