const dotenv = require('dotenv');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { Temple, DarshanService, User } = require('../models');
const { syncTempleDarshanPricing } = require('../services/templeService');

dotenv.config();

/**
 * Verified zero-fee sacred destinations where official general visitor entry / timed registration is free.
 * Never invents paid prices or adds convenience surcharges (price: 0, convenienceFeePercent: 0).
 */
const FREE_SACRED_PASSES = [
  {
    templeName: 'Sri Harmandir Sahib (Golden Temple)',
    service: {
      name: 'Free General Darshan & Sarovar Entry Pass',
      type: 'Normal',
      description:
        'Official zero-fee entry reservation for devotees visiting Sri Harmandir Sahib. No ticket fee or convenience charge applies.',
      price: 0,
      currency: 'INR',
      convenienceFeePercent: 0,
      availableSlots: 800,
      timeSlots: ['05:00 AM - 08:00 AM', '09:00 AM - 12:00 PM', '04:00 PM - 08:00 PM'],
      durationMinutes: 90,
    },
  },
  {
    templeName: 'Sheikh Zayed Grand Mosque',
    service: {
      name: 'Free Timed Visitor Entry Registration',
      type: 'Normal',
      description:
        'Complimentary official timed-entry visitor pass in accordance with Sheikh Zayed Grand Mosque free public entry guidelines.',
      price: 0,
      currency: 'INR',
      convenienceFeePercent: 0,
      availableSlots: 600,
      timeSlots: ['09:00 AM - 11:00 AM', '12:00 PM - 02:00 PM', '04:30 PM - 06:30 PM'],
      durationMinutes: 90,
    },
  },
  {
    templeName: 'Basilica of Bom Jesus',
    service: {
      name: 'Free Sanctuary & Heritage Entry Pass',
      type: 'Normal',
      description:
        'Complimentary visitor slot registration for Basilica of Bom Jesus, Old Goa. Free admission with zero booking fee.',
      price: 0,
      currency: 'INR',
      convenienceFeePercent: 0,
      availableSlots: 500,
      timeSlots: ['09:00 AM - 11:30 AM', '02:00 PM - 04:30 PM', '04:30 PM - 06:00 PM'],
      durationMinutes: 60,
    },
  },
  {
    templeName: 'BAPS Shri Swaminarayan Akshardham (Robbinsville)',
    service: {
      name: 'Free General Mandir Darshan Pass',
      type: 'Normal',
      description:
        'Complimentary general darshan visitor reservation. Admission is completely free with no hidden fees.',
      price: 0,
      currency: 'INR',
      convenienceFeePercent: 0,
      availableSlots: 700,
      timeSlots: ['09:00 AM - 12:00 PM', '12:30 PM - 03:30 PM', '04:00 PM - 07:00 PM'],
      durationMinutes: 90,
    },
  },
  {
    templeName: 'Fushimi Inari Taisha',
    service: {
      name: 'Free Shrine Precinct Prayer & Visit Pass',
      type: 'Normal',
      description:
        'Complimentary open-precinct visitor slot registration. Fushimi Inari Taisha has free admission.',
      price: 0,
      currency: 'INR',
      convenienceFeePercent: 0,
      availableSlots: 750,
      timeSlots: ['07:00 AM - 09:30 AM', '10:00 AM - 01:00 PM', '03:00 PM - 06:00 PM'],
      durationMinutes: 90,
    },
  },
];

const seedFreeDarshanPasses = async () => {
  await connectDB();

  const fallbackOrganizer =
    (await User.findOne({ role: 'organizer' }).select('_id')) ||
    (await User.findOne({ role: 'admin' }).select('_id'));

  if (!fallbackOrganizer) {
    throw new Error('No organizer or admin account found. Please seed users first.');
  }

  let createdCount = 0;
  let updatedTemples = 0;

  for (const item of FREE_SACRED_PASSES) {
    const temple = await Temple.findOne({ name: item.templeName, isActive: true });
    if (!temple) continue;

    const organizerId = temple.organizer || fallbackOrganizer._id;
    if (!temple.organizer) {
      temple.organizer = organizerId;
      await temple.save();
    }

    const existingFree = await DarshanService.findOne({
      temple: temple._id,
      name: item.service.name,
    });

    if (!existingFree) {
      await DarshanService.create({
        temple: temple._id,
        organizer: organizerId,
        ...item.service,
        isActive: true,
      });
      createdCount += 1;
    }

    await syncTempleDarshanPricing(temple._id);
    updatedTemples += 1;
  }

  console.log(
    `Free Darshan passes synced: ${createdCount} new service(s) added across ${updatedTemples} verified destinations.`
  );
};

if (require.main === module) {
  seedFreeDarshanPasses()
    .then(() => mongoose.disconnect())
    .catch(async (err) => {
      console.error('Failed to seed free darshan passes:', err.message);
      await mongoose.disconnect();
      process.exit(1);
    });
}

module.exports = { seedFreeDarshanPasses };
