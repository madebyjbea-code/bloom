// Puts a member's saved account into the app's local state after sign-in.
import { useStore } from './store';
import { getHabitsForUser } from './springProgram';

export function hydrateAccount(user, stats) {
  if (!user) return;
  const prev = useStore.getState();
  const sameUser = prev.userId === user.id;
  useStore.getState().setUser({
    userId: user.id,
    accessCode: user.access_code,
    name: user.name,
    avatarType: user.avatar_type,
    avatarName: user.avatar_name,
    avatarEmoji: user.avatar_emoji,
    chronotype: user.chronotype,
    lifestyleLevel: user.lifestyle_level,
    archetypeKey: user.archetype_key || null,
    archetypeName: user.archetype_name || null,
    archetypeIcon: user.archetype_icon || null,
    health: stats?.health ?? prev.health ?? 78,
    coins: stats?.coins ?? 0,
    greenEnergy: stats?.green_energy ?? 0,
    level: stats?.level ?? 1,
  });
  // Only rebuild the habit list when this device didn't already have this member
  if (!sameUser) {
    const src = user.archetype_key || user.chronotype || 'steadybuilder';
    useStore.getState().setHabits(getHabitsForUser(src, user.current_week || 1));
  }
}
