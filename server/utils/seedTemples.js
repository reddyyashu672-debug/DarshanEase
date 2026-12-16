const mongoose = require('mongoose');
const dotenv = require('dotenv');
const connectDB = require('../config/db');
const { User, Temple, DarshanService } = require('../models');

dotenv.config();

const TEMPLE_SEED_DATA = [
  {
    name: 'Sri Kashi Vishwanath Temple',
    deity: 'Lord Shiva (Vishwanath)',
    description:
      'One of the twelve sacred Jyotirlingas dedicated to Lord Shiva, situated along the western bank of the holy Ganga in Varanasi. Devotees visit throughout the year for serene Garbhagriha and Sugam Darshan.',
    location: {
      address: 'Lahori Tola, Dashashwamedh Ghat Road',
      city: 'Varanasi',
      state: 'Uttar Pradesh',
      pincode: '221001',
    },
    timings: {
      openingTime: '03:00 AM',
      closingTime: '11:00 PM',
      morningSlot: '04:00 AM - 12:00 PM',
      eveningSlot: '04:00 PM - 10:30 PM',
    },
    images: ['/uploads/temples/kashi-vishwanath.jpg'],
    featured: true,
    services: [
      {
        name: 'General Queue Darshan',
        type: 'Normal',
        description: 'Standard queue entry for peaceful darshan of the Jyotirlinga.',
        price: 50,
        convenienceFeePercent: 5,
        availableSlots: 400,
        timeSlots: ['06:00 AM - 08:00 AM', '09:00 AM - 11:00 AM', '05:00 PM - 07:00 PM'],
        durationMinutes: 60,
      },
      {
        name: 'Sugam VIP Darshan',
        type: 'VIP',
        description: 'Priority assisted entry with shorter wait time and prasad token.',
        price: 350,
        convenienceFeePercent: 5,
        availableSlots: 120,
        timeSlots: ['07:00 AM - 08:30 AM', '10:00 AM - 11:30 AM', '06:00 PM - 07:30 PM'],
        durationMinutes: 30,
      },
    ],
  },
  {
    name: 'Tirumala Sri Venkateswara Temple',
    deity: 'Lord Venkateswara (Balaji)',
    description:
      'Perched atop the scenic seven hills of Tirumala, this revered shrine of Lord Venkateswara welcomes pilgrims from around the globe with well-organized Sarva and Special Entry Darshan slots.',
    location: {
      address: 'Sannidhi Street, Tirumala Hills',
      city: 'Tirupati',
      state: 'Andhra Pradesh',
      pincode: '517504',
    },
    timings: {
      openingTime: '02:30 AM',
      closingTime: '11:30 PM',
      morningSlot: '05:30 AM - 01:00 PM',
      eveningSlot: '03:00 PM - 10:00 PM',
    },
    images: ['/uploads/temples/tirumala-venkateswara.jpg'],
    featured: true,
    services: [
      {
        name: 'Sarva Darshan (Normal)',
        type: 'Normal',
        description: 'Scheduled general entry slot for devotees seeking Lord Balaji blessings.',
        price: 100,
        convenienceFeePercent: 5,
        availableSlots: 500,
        timeSlots: ['06:00 AM - 09:00 AM', '10:00 AM - 01:00 PM', '04:00 PM - 07:00 PM'],
        durationMinutes: 90,
      },
      {
        name: 'Special Entry VIP Darshan',
        type: 'VIP',
        description: 'Fast-track Sheeghra Darshan queue including Laddu Prasadam coupon.',
        price: 500,
        convenienceFeePercent: 5,
        availableSlots: 150,
        timeSlots: ['07:00 AM - 08:30 AM', '11:00 AM - 12:30 PM', '05:00 PM - 06:30 PM'],
        durationMinutes: 45,
      },
    ],
  },
  {
    name: 'Sri Meenakshi Sundareswarar Temple',
    deity: 'Goddess Meenakshi & Lord Sundareswarar',
    description:
      'An architectural jewel of Dravidian heritage in Madurai, renowned for its towering sculpted gopurams, Golden Lotus Tank, and deeply spiritual daily Aarti rituals.',
    location: {
      address: 'Madurai Main, East Chitrai Street',
      city: 'Madurai',
      state: 'Tamil Nadu',
      pincode: '625001',
    },
    timings: {
      openingTime: '05:00 AM',
      closingTime: '09:30 PM',
      morningSlot: '05:00 AM - 12:30 PM',
      eveningSlot: '04:00 PM - 09:30 PM',
    },
    images: ['/uploads/temples/meenakshi-amman.jpg'],
    featured: true,
    services: [
      {
        name: 'General Sanctum Darshan',
        type: 'Normal',
        description: 'Standard temple entry covering Goddess Meenakshi and Sundareswarar shrines.',
        price: 40,
        convenienceFeePercent: 5,
        availableSlots: 350,
        timeSlots: ['06:00 AM - 08:00 AM', '09:00 AM - 11:00 AM', '05:00 PM - 07:00 PM'],
        durationMinutes: 60,
      },
      {
        name: 'Special Priority Darshan',
        type: 'VIP',
        description: 'Dedicated quick-access lane for both main sanctums during peak hours.',
        price: 250,
        convenienceFeePercent: 5,
        availableSlots: 100,
        timeSlots: ['07:30 AM - 09:00 AM', '10:30 AM - 12:00 PM', '06:00 PM - 07:30 PM'],
        durationMinutes: 35,
      },
    ],
  },
  {
    name: 'Shree Somnath Jyotirlinga Temple',
    deity: 'Lord Shiva (Somnath)',
    description:
      'Standing majestically beside the Arabian Sea at Prabhas Patan, Somnath is revered as the eternal first Jyotirlinga, offering tranquil oceanfront pradakshina and evening Aarti.',
    location: {
      address: 'Somnath Mandir Road, Prabhas Patan',
      city: 'Veraval',
      state: 'Gujarat',
      pincode: '362268',
    },
    timings: {
      openingTime: '06:00 AM',
      closingTime: '10:00 PM',
      morningSlot: '06:00 AM - 12:00 PM',
      eveningSlot: '04:00 PM - 09:30 PM',
    },
    images: ['/uploads/temples/somnath-temple.jpg'],
    featured: true,
    services: [
      {
        name: 'Normal Sabhamandap Darshan',
        type: 'Normal',
        description: 'Regular slot entry to the main Sabhamandap for Somnath Mahadev darshan.',
        price: 30,
        convenienceFeePercent: 5,
        availableSlots: 450,
        timeSlots: ['06:30 AM - 08:30 AM', '09:30 AM - 11:30 AM', '05:30 PM - 07:30 PM'],
        durationMinutes: 45,
      },
      {
        name: 'VIP Aarti & Priority Darshan',
        type: 'VIP',
        description: 'Reserved priority viewing zone during morning or evening Aarti.',
        price: 300,
        convenienceFeePercent: 5,
        availableSlots: 90,
        timeSlots: ['07:00 AM - 08:00 AM', '11:30 AM - 12:30 PM', '06:45 PM - 07:45 PM'],
        durationMinutes: 40,
      },
    ],
  },
];

const seedTemples = async () => {
  await connectDB();

  let organizer = await User.findOne({ email: 'organizer@darshanease.com' });
  if (!organizer) {
    organizer = await User.create({
      name: 'Bharati Temple Trust',
      email: 'organizer@darshanease.com',
      password: process.env.ADMIN_PASSWORD || 'Organizer@2026!',
      phone: '9820011223',
      role: 'organizer',
      organizationName: 'All India Sacred Heritage Trust',
      isActive: true,
    });
    console.log(`Seeded temple organizer: ${organizer.email}`);
  }

  let createdTemples = 0;
  let createdServices = 0;

  for (const item of TEMPLE_SEED_DATA) {
    let temple = await Temple.findOne({ name: item.name });
    if (!temple) {
      temple = await Temple.create({
        name: item.name,
        deity: item.deity,
        description: item.description,
        location: item.location,
        timings: item.timings,
        images: item.images,
        featured: item.featured,
        organizer: organizer._id,
        isActive: true,
      });
      createdTemples += 1;
    }

    for (const svc of item.services) {
      const existingSvc = await DarshanService.findOne({
        temple: temple._id,
        name: svc.name,
      });
      if (!existingSvc) {
        await DarshanService.create({
          ...svc,
          temple: temple._id,
          organizer: organizer._id,
          isActive: true,
        });
        createdServices += 1;
      }
    }
  }

  console.log(
    `Temple seeding complete. Added ${createdTemples} temple(s) and ${createdServices} darshan service(s).`
  );
};

seedTemples()
  .then(async () => {
    await mongoose.connection.close();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error('Temple seed failed:', error.message);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(1);
  });
