import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { env } from '../config/env';
import { User } from '../models/User';

const createAdmin = async () => {
  const email = (process.env.ADMIN_EMAIL || 'admin@storyart.gallery').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || 'StoryArtAdmin!2026';
  const name = process.env.ADMIN_NAME || 'Story Art Curator';
  const mobile = process.env.ADMIN_MOBILE || '+91 98200 11223';

  await connectDatabase();

  const existing = await User.findOne({ email });
  const passwordHash = await bcrypt.hash(password, env.bcryptRounds);

  if (existing) {
    existing.role = 'super_admin';
    existing.passwordHash = passwordHash;
    existing.emailVerified = true;
    existing.accountStatus = 'active';
    await existing.save();
    console.log(`Updated existing Super Admin account: ${email}`);
  } else {
    await User.create({
      name,
      email,
      mobile,
      passwordHash,
      role: 'super_admin',
      emailVerified: true,
      accountStatus: 'active',
    });
    console.log(`Created new Super Admin account: ${email}`);
  }

  await disconnectDatabase();
};

createAdmin().catch((err) => {
  console.error('Failed to create admin user:', err);
  process.exit(1);
});
