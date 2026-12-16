const mongoose = require('mongoose');

const templeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Temple name is required'],
      trim: true,
      maxlength: [180, 'Temple name cannot exceed 180 characters'],
    },
    religion: {
      type: String,
      trim: true,
      default: 'Hinduism',
      maxlength: [80, 'Religion cannot exceed 80 characters'],
    },
    tradition: {
      type: String,
      trim: true,
      default: '',
      maxlength: [100, 'Tradition cannot exceed 100 characters'],
    },
    category: {
      type: String,
      trim: true,
      default: 'Temple',
      maxlength: [100, 'Place category cannot exceed 100 characters'],
    },
    deity: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Deity name cannot exceed 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [4000, 'Description cannot exceed 4000 characters'],
    },
    history: {
      type: String,
      trim: true,
      default: '',
      maxlength: [5000, 'Historical information cannot exceed 5000 characters'],
    },
    location: {
      country: {
        type: String,
        required: [true, 'Country is required'],
        trim: true,
        default: 'India',
      },
      state: {
        type: String,
        trim: true,
        default: '',
      },
      city: {
        type: String,
        trim: true,
        default: '',
      },
      address: {
        type: String,
        trim: true,
        default: '',
      },
      pincode: {
        type: String,
        trim: true,
        default: '',
      },
      latitude: {
        type: Number,
        min: [-90, 'Latitude must be between -90 and 90'],
        max: [90, 'Latitude must be between -90 and 90'],
        default: null,
      },
      longitude: {
        type: Number,
        min: [-180, 'Longitude must be between -180 and 180'],
        max: [180, 'Longitude must be between -180 and 180'],
        default: null,
      },
      geo: {
        type: {
          type: String,
          enum: ['Point'],
        },
        coordinates: {
          type: [Number],
        },
      },
    },
    timings: {
      openingTime: {
        type: String,
        trim: true,
        default: '',
      },
      closingTime: {
        type: String,
        trim: true,
        default: '',
      },
      morningSlot: {
        type: String,
        trim: true,
        default: '',
      },
      eveningSlot: {
        type: String,
        trim: true,
        default: '',
      },
      openingHoursRaw: {
        type: String,
        trim: true,
        default: '',
      },
      weeklyHolidays: {
        type: [String],
        default: [],
      },
    },
    contact: {
      phone: {
        type: String,
        trim: true,
        default: '',
      },
      email: {
        type: String,
        trim: true,
        lowercase: true,
        default: '',
      },
    },
    officialWebsite: {
      type: String,
      trim: true,
      default: '',
    },
    images: {
      type: [String],
      default: [],
    },
    media3d: {
      glbUrl: {
        type: String,
        trim: true,
        default: '',
      },
      attribution: {
        type: String,
        trim: true,
        default: '',
      },
    },
    accessibility: {
      wheelchairAccessible: {
        type: Boolean,
        default: false,
      },
      audioGuide: {
        type: Boolean,
        default: false,
      },
      rampsOrElevators: {
        type: Boolean,
        default: false,
      },
      parkingAvailable: {
        type: Boolean,
        default: false,
      },
      notes: {
        type: String,
        trim: true,
        default: '',
        maxlength: [1000, 'Accessibility notes cannot exceed 1000 characters'],
      },
    },
    visitorGuidelines: {
      type: String,
      trim: true,
      default: '',
      maxlength: [2000, 'Visitor guidelines cannot exceed 2000 characters'],
    },
    communityPrivacy: {
      isSensitiveLocation: {
        type: Boolean,
        default: false,
      },
      restrictedAccess: {
        type: Boolean,
        default: false,
      },
      privacyNotice: {
        type: String,
        trim: true,
        default: '',
        maxlength: [1000, 'Privacy notice cannot exceed 1000 characters'],
      },
    },
    darshanAvailability: {
      type: Boolean,
      default: false,
    },
    normalDarshanPrice: {
      type: Number,
      min: [0, 'Normal darshan price cannot be negative'],
      default: null,
    },
    vipDarshanPrice: {
      type: Number,
      min: [0, 'VIP darshan price cannot be negative'],
      default: null,
    },
    otherServices: {
      type: [String],
      default: [],
    },
    bookingInstructions: {
      type: String,
      trim: true,
      default: '',
      maxlength: [2000, 'Booking instructions cannot exceed 2000 characters'],
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    lastVerifiedAt: {
      type: Date,
      default: null,
    },
    source: {
      name: {
        type: String,
        trim: true,
        default: 'Organizer Submission',
      },
      externalId: {
        type: String,
        trim: true,
      },
      url: {
        type: String,
        trim: true,
        default: '',
      },
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    featured: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Keep GeoJSON Point synchronized when numeric latitude & longitude are set
templeSchema.pre('save', function () {
  const lat = this.location?.latitude;
  const lon = this.location?.longitude;
  if (typeof lat === 'number' && typeof lon === 'number' && !Number.isNaN(lat) && !Number.isNaN(lon)) {
    this.location.geo = {
      type: 'Point',
      coordinates: [lon, lat],
    };
  } else if (this.location) {
    this.location.geo = undefined;
  }
});

templeSchema.index({
  name: 'text',
  deity: 'text',
  religion: 'text',
  category: 'text',
  'location.country': 'text',
  'location.state': 'text',
  'location.city': 'text',
});
templeSchema.index({ isActive: 1, verificationStatus: 1, 'location.country': 1, 'location.city': 1 });
templeSchema.index({ religion: 1, category: 1 });
templeSchema.index({ organizer: 1, isActive: 1 });
templeSchema.index({ featured: -1, createdAt: -1 });
templeSchema.index({ 'source.externalId': 1 }, { unique: true, sparse: true });
templeSchema.index({ 'location.geo': '2dsphere' }, { sparse: true });

module.exports = mongoose.model('Temple', templeSchema);
