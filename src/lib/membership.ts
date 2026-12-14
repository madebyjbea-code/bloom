// src/lib/membership.ts — SERVER ONLY (API routes). Never import from a component.
//
// Every WELL account is created with an access code from a founding member
// purchase. This gives that account a lifetime "founding member" enrollment,
// so it keeps full access if the paywall (NEXT_PUBLIC_ENABLE_PAYWALL) is
// ever switched on. Without it, founding members would drop to the free tier.
//
// Safe to call as often as you like: it only adds the enrollment if it's missing.
import { adminClient } from './serverAuth';

export const FOUNDING_SLUG = 'well-founding';

let _productId: string | null = null;

async function foundingProductId(): Promise<string | null> {
  if (_productId) return _productId;
  const admin = adminClient();
  const { data: found } = await admin.from('products').select('id').eq('slug', FOUNDING_SLUG).maybeSingle();
  if (found?.id) return (_productId = found.id);
  // First run: create the product. `kind: beta` = ongoing access, no end date.
  const { data: made, error } = await admin.from('products')
    .upsert({ slug: FOUNDING_SLUG, name: 'WELL Founding Member', type: 'course', kind: 'beta', active: true }, { onConflict: 'slug' })
    .select('id').single();
  if (error || !made?.id) { console.error('[membership] product', error); return null; }
  return (_productId = made.id);
}

export async function ensureFoundingMembership(userId: string, accessCode?: string | null): Promise<void> {
  if (!userId) return;
  try {
    const productId = await foundingProductId();
    if (!productId) return;
    const admin = adminClient();
    const { data: existing } = await admin.from('enrollments').select('id')
      .eq('user_id', userId).eq('product_id', productId).maybeSingle();
    if (existing) return;
    const { error } = await admin.from('enrollments').insert({
      user_id: userId, product_id: productId, status: 'active',
      access_code: accessCode || null, expires_at: null,
    });
    // 23505 = already there (two tabs at once) — that's fine
    if (error && error.code !== '23505') console.error('[membership] enrollment', error);
  } catch (e) {
    console.error('[membership]', e);
  }
}
