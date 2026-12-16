const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const connectDB = require('../config/db');
const { SacredTaxonomy, Temple, User } = require('../models');
const { importTempleDataset } = require('../services/templeImportService');

dotenv.config();

const RELIGIONS = [
  { name: 'Hinduism', description: 'Hindu temples, mandirs, jyotirlingas, and shrines' },
  { name: 'Christianity', description: 'Churches, cathedrals, basilicas, and chapels' },
  { name: 'Islam', description: 'Mosques, masjids, and historic Islamic heritage sites' },
  { name: 'Sikhism', description: 'Gurudwaras and Sikh historical shrines' },
  { name: 'Buddhism', description: 'Buddhist temples, monasteries, pagodas, and stupas' },
  { name: 'Jainism', description: 'Jain temples and tirtha pilgrimage shrines' },
  { name: 'Judaism', description: 'Synagogues and Jewish heritage sanctuaries' },
  { name: 'Shinto', description: 'Shinto shrines and sacred torii sanctuaries' },
  { name: 'Taoism', description: 'Taoist temples and sacred mountain halls' },
  {
    name: 'Indigenous & Traditional',
    description: 'Indigenous and traditional spiritual heritage sites respecting community protocols',
  },
];

const CATEGORIES = [
  'Temple',
  'Hindu Temple',
  'Jyotirlinga',
  'Vaishnava Divya Desam',
  'Shakti Peetha & Dravidian Temple',
  'Historic Heritage Temple',
  'Church',
  'Cathedral',
  'Mosque',
  'Gurdwara',
  'Monastery',
  'Buddhist Temple',
  'Buddhist Monastery',
  'Stupa',
  'Jain Temple',
  'Synagogue',
  'Shrine',
  'Shinto Shrine',
  'Sacred Site',
];

const toSlug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const seedSacredPlaces = async () => {
  await connectDB();

  const adminUser = await User.findOne({ role: 'admin' });

  // 1. Seed religions & categories into SacredTaxonomy
  let taxonomyAdded = 0;
  for (const r of RELIGIONS) {
    const res = await SacredTaxonomy.updateOne(
      { kind: 'religion', slug: toSlug(r.name) },
      {
        $setOnInsert: {
          kind: 'religion',
          name: r.name,
          slug: toSlug(r.name),
          description: r.description,
          isActive: true,
        },
      },
      { upsert: true }
    );
    if (res.upsertedCount > 0) taxonomyAdded += 1;
  }

  for (const cat of CATEGORIES) {
    const res = await SacredTaxonomy.updateOne(
      { kind: 'category', slug: toSlug(cat) },
      {
        $setOnInsert: {
          kind: 'category',
          name: cat,
          slug: toSlug(cat),
          isActive: true,
        },
      },
      { upsert: true }
    );
    if (res.upsertedCount > 0) taxonomyAdded += 1;
  }

  // 2. Ensure all existing documents have GeoJSON Point synced for 2dsphere $geoNear queries
  const geoMissing = await Temple.find({
    'location.latitude': { $ne: null },
    'location.longitude': { $ne: null },
    'location.geo.coordinates': { $exists: false },
  });
  for (const doc of geoMissing) {
    await doc.save();
  }

  // 3. Import curated multi-faith sacred places idempotently
  const dataPath = path.join(__dirname, '..', 'data', 'curatedSacredPlaces.json');
  const records = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

  const summary = await importTempleDataset(records, {
    sourceName: 'Curated Multi-Faith Directory',
    markVerified: true,
    adminUserId: adminUser?._id || null,
  });

  // Ensure indexes exist
  await Temple.syncIndexes();

  console.log(`SacredTaxonomy seeded: ${taxonomyAdded} new taxonomy entries added.`);
  console.log(
    `Multi-faith dataset summary: imported=${summary.importedCount}, skippedDuplicates=${summary.skippedDuplicateCount}, invalid=${summary.invalidCount}`
  );
};

seedSacredPlaces()
  .then(async () => {
    await mongoose.connection.close();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error('Sacred places seed failed:', error.message);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(1);
  });
