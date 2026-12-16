const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const connectDB = require('../config/db');
const { Temple, User } = require('../models');
const { syncTempleDarshanPricing } = require('../services/templeService');
const { importTempleDataset } = require('../services/templeImportService');

dotenv.config();

const INDIAN_TEMPLE_BACKFILL = {
  'Sri Kashi Vishwanath Temple': {
    religion: 'Hinduism',
    category: 'Jyotirlinga',
    history:
      'One of the twelve sacred Jyotirlingas mentioned in ancient Puranic texts; the present structure was rebuilt in 1780 CE by Maharani Ahilyabai Holkar of Indore.',
    latitude: 25.3109,
    longitude: 83.0107,
    officialWebsite: 'https://www.shrikashivishwanath.org',
    otherServices: ['Sugam Darshan Desk', 'Prasad Counter', 'Wheelchair Assistance'],
    bookingInstructions:
      'Carry a valid government photo ID matching your booking pass. Arrive 20 minutes before your selected slot.',
    externalId: 'darshanease:in-kashi-vishwanath',
  },
  'Tirumala Sri Venkateswara Temple': {
    religion: 'Hinduism',
    category: 'Vaishnava Divya Desam',
    history:
      'Revered in Tamil Sangam literature and Pallava, Chola, and Vijayanagara inscriptions spanning more than a millennium atop Tirumala hills.',
    latitude: 13.6833,
    longitude: 79.3472,
    officialWebsite: 'https://www.tirumala.org',
    otherServices: ['Laddu Prasadam Counter', 'Cloakroom', 'Free Anna Prasadam'],
    bookingInstructions:
      'Traditional attire is recommended. Present your booking code and original ID proof at the designated entry gate.',
    externalId: 'darshanease:in-tirumala-venkateswara',
  },
  'Sri Meenakshi Sundareswarar Temple': {
    religion: 'Hinduism',
    category: 'Shakti Peetha & Dravidian Temple',
    history:
      'Originally built during the Pandyan era and extensively expanded in the 16th–17th centuries under the Nayak rulers of Madurai.',
    latitude: 9.9195,
    longitude: 78.1193,
    officialWebsite: 'https://www.maduraimeenakshi.org',
    otherServices: ['Thousand Pillar Hall Museum', 'Footwear Deposit', 'Guided Heritage Info'],
    bookingInstructions:
      'Mobile phones and cameras may require deposit at temple counters. Report 15 minutes prior to slot time.',
    externalId: 'darshanease:in-meenakshi-amman',
  },
  'Shree Somnath Jyotirlinga Temple': {
    religion: 'Hinduism',
    category: 'Jyotirlinga',
    history:
      'Revered as the Adi Jyotirlinga on the coast of Prabhas Patan; the modern Chalukya-style sandstone temple was reconstructed and consecrated in 1951.',
    latitude: 20.888,
    longitude: 70.4012,
    officialWebsite: 'https://somnath.org',
    otherServices: ['Seafront Promenade', 'Evening Light & Sound Show', 'Prasadam Hall'],
    bookingInstructions:
      'Electronics are restricted inside the main sanctum. Keep your digital or printed pass ready at security check.',
    externalId: 'darshanease:in-somnath-jyotirlinga',
  },
};

const seedGlobalTemples = async () => {
  await connectDB();

  const adminUser = await User.findOne({ role: 'admin' });

  // 1. Backfill existing Indian DarshanEase-bookable temples with full global metadata
  const existingIndian = await Temple.find({
    name: { $in: Object.keys(INDIAN_TEMPLE_BACKFILL) },
  });

  let updatedExisting = 0;
  for (const temple of existingIndian) {
    const meta = INDIAN_TEMPLE_BACKFILL[temple.name];
    temple.religion = meta.religion;
    temple.category = meta.category;
    temple.history = meta.history;
    temple.location.country = 'India';
    temple.location.latitude = meta.latitude;
    temple.location.longitude = meta.longitude;
    temple.officialWebsite = meta.officialWebsite;
    temple.otherServices = meta.otherServices;
    temple.bookingInstructions = meta.bookingInstructions;
    temple.verificationStatus = 'verified';
    temple.verifiedBy = adminUser?._id || null;
    temple.lastVerifiedAt = new Date();
    temple.source = {
      name: 'DarshanEase Curated',
      externalId: meta.externalId,
      url: meta.officialWebsite,
    };
    await temple.save();
    await syncTempleDarshanPricing(temple._id);
    updatedExisting += 1;
  }

  // 2. Import curated global directory temples across 13+ additional countries
  const datasetPath = path.join(__dirname, '..', 'data', 'curatedGlobalTemples.json');
  const globalRecords = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));

  const importSummary = await importTempleDataset(globalRecords, {
    sourceName: 'Curated Heritage Directory',
    markVerified: true,
    adminUserId: adminUser?._id || null,
  });

  console.log(`Updated ${updatedExisting} existing Indian temple(s) with global metadata.`);
  console.log(
    `Global dataset import summary: imported=${importSummary.importedCount}, skippedDuplicates=${importSummary.skippedDuplicateCount}, invalid=${importSummary.invalidCount}`
  );
};

seedGlobalTemples()
  .then(async () => {
    await mongoose.connection.close();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error('Global temple seed failed:', error.message);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(1);
  });
