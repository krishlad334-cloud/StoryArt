import { env } from '../config/env';
import { User } from '../models/User';
import { hashPassword } from '../utils/password';
import { normalizeMobileNumber } from '../utils/phone';

export const ensureNormalizedUserMobiles = async (): Promise<void> => {
  const usersWithoutNormalized = await User.find({
    mobile: { $exists: true, $ne: '' },
    $or: [{ normalizedMobile: { $exists: false } }, { normalizedMobile: '' }],
  })
    .select('_id mobile')
    .limit(500)
    .lean();

  if (usersWithoutNormalized.length === 0) return;

  for (const user of usersWithoutNormalized) {
    const normalized = normalizeMobileNumber(user.mobile);
    if (!normalized) continue;
    const collision = await User.exists({
      _id: { $ne: user._id },
      normalizedMobile: normalized,
    });
    if (collision) continue;

    await User.updateOne({ _id: user._id }, { $set: { normalizedMobile: normalized } }).catch(
      () => undefined
    );
  }
};

export const ensureInitialAdmin = async (): Promise<void> => {
  if (env.isTest) return;

  const existingAdminCount = await User.countDocuments({ role: 'super_admin' });
  if (existingAdminCount > 0) return;

  const email = process.env.ADMIN_EMAIL?.toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD;
  const username = process.env.ADMIN_USERNAME?.toLowerCase().trim();
  const name = process.env.ADMIN_NAME?.trim() || 'Story Art Curator';
  const mobile = process.env.ADMIN_MOBILE?.trim() || '+91 98000 00000';

  if (!email || !password || password.length < 8) {
    console.warn(
      '[Auth] No Super Admin exists yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (min 8 chars) or run "npm run create-admin" to initialize admin access.'
    );
    return;
  }

  const passwordHash = await hashPassword(password);
  await User.create({
    name,
    ...(username ? { username } : {}),
    email,
    mobile,
    passwordHash,
    role: 'super_admin',
    emailVerified: true,
    accountStatus: 'active',
  });

  console.info(`[Auth] Initialized initial Super Admin account (${email}) from environment config`);
};
