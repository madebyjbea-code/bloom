// src/lib/avatarUrl.js
// One place that builds the DiceBear "personas" URL from the saved avatar
// settings, so Home, Profile and Community all show the same face.
// Expression follows health (getMoodExpression), exactly like the profile.

import { getMoodExpression } from './avatarMood';

export function buildAvatarUrl(s) {
  const baseEyes = (s.avatarEyes === 'glasses' || s.avatarEyes === 'sunglasses') ? s.avatarEyes : 'open';
  const { mouth, eyes } = getMoodExpression(s.health ?? 78, baseEyes, { isRestDay: !!s.isRestDayToday });
  const p = new URLSearchParams();
  p.set('seed', s.name || 'wellness');
  p.set('skinColor', s.avatarSkin || 'eeb4a4');
  p.set('hair', s.avatarHair || 'shortCombover');
  p.set('hairColor', s.avatarHairColor || '6c4545');
  p.set('eyes', eyes);
  p.set('mouth', mouth);
  p.set('backgroundColor', s.avatarBg || 'b6e3f4');
  p.set('body', s.avatarAccessory || 'rounded');
  p.set('facialHairProbability', '0');
  return `https://api.dicebear.com/9.x/personas/svg?${p.toString()}`;
}

// Hook-free selector for components: pass useStore.getState() or a picked object.
export function avatarUrlFromStore(state) {
  return buildAvatarUrl(state);
}
