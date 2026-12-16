const mongoose = require('mongoose');
const dotenv = require('dotenv');
const connectDB = require('../config/db');
const { User } = require('../models');

dotenv.config();

/**
 * Protected CLI seed script to provision the initial Admin account.
 * Reads ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD from server/.env.
 */
const seedAdmin = async () => {
  const adminName = (process.env.ADMIN_NAME || 'DarshanEase Admin').trim();
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || '';

  if (!adminEmail || !adminPassword) {
    throw new Error(
      'ADMIN_EMAIL and ADMIN_PASSWORD must be set in server/.env before running the admin seed script.'
    );
  }

  if (adminPassword.length < 8) {
    throw new Error(
      'ADMIN_PASSWORD must be at least 8 characters long for security.'
    );
  }

  await connectDB();

  const existingByEmail = await User.findOne({ email: adminEmail });
  if (existingByEmail) {
    if (existingByEmail.role !== 'admin') {
      throw new Error(
        `A non-admin user already exists with email ${adminEmail}. Use a dedicated admin email.`
      );
    }

    console.log(`Admin account already exists (${adminEmail}). No changes made.`);
    return;
  }

  const adminUser = await User.create({
    name: adminName,
    email: adminEmail,
    password: adminPassword,
    role: 'admin',
    isActive: true,
  });

  console.log(`Admin account seeded successfully: ${adminUser.email} (ID: ${adminUser._id})`);
};

seedAdmin()
  .then(async () => {
    await mongoose.connection.close();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error('Admin seed failed:', error.message);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(1);
  });
