import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { env } from '../config/env';
import { User } from '../models/User';

const createAdmin = async () => {
  const email = process.env.ADMIN_EMAIL?.toLowerCase().trim();
  const username = (process.env.ADMIN_USERNAME || '').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || 'Story Art Curator';
  const mobile = process.env.ADMIN_MOBILE || '+91 98200 11223';

  if (!email) {
    throw new Error('ADMIN_EMAIL must be set');
  }
  if (!password || password.length < 8 || password.length > 128) {
    throw new Error('ADMIN_PASSWORD must be between 8 and 128 characters');
  }

  await connectDatabase();

  try {
    await User.init();
    const existing =
      (await User.findOne({ email })) || (await User.findOne({ role: 'super_admin' }));
    if (username) {
      const usernameOwner = await User.findOne({ username });
      if (usernameOwner && String(usernameOwner._id) !== String(existing?._id)) {
        throw new Error('ADMIN_USERNAME is already assigned to another account');
      }
    }

    const passwordHash = await bcrypt.hash(password, env.bcryptRounds);

    if (existing) {
      existing.email = email;
      existing.name = name;
      if (username) existing.username = username;
      existing.role = 'super_admin';
      existing.passwordHash = passwordHash;
      existing.emailVerified = true;
      existing.accountStatus = 'active';
      existing.refreshTokens = [];
      await existing.save();
      console.log(`Updated existing Super Admin account: ${email}`);
    } else {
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
      console.log(`Created new Super Admin account: ${email}`);
    }
  } finally {
    await disconnectDatabase();
  }
};

createAdmin().catch((err) => {
  console.error('Failed to create admin user:', err);
  process.exit(1);
});
