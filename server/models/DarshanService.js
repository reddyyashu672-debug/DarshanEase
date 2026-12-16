const mongoose = require('mongoose');

const darshanServiceSchema = new mongoose.Schema(
  {
    temple: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Temple',
      required: [true, 'Temple reference is required'],
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Organizer reference is required'],
    },
    name: {
      type: String,
      required: [true, 'Darshan service name is required'],
      trim: true,
      maxlength: [120, 'Service name cannot exceed 120 characters'],
    },
    type: {
      type: String,
      enum: ['Normal', 'VIP', 'Special', 'Aarti'],
      required: [true, 'Darshan category (Normal, VIP, Special, or Aarti) is required'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    price: {
      type: Number,
      required: [true, 'Ticket price is required'],
      min: [0, 'Ticket price cannot be negative'],
    },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'INR',
      maxlength: [10, 'Currency code cannot exceed 10 characters'],
    },
    convenienceFeePercent: {
      type: Number,
      default: 5,
      min: [0, 'Convenience fee percentage cannot be negative'],
      max: [50, 'Convenience fee percentage cannot exceed 50%'],
    },
    availableSlots: {
      type: Number,
      required: [true, 'Available slot capacity is required'],
      min: [0, 'Available slots cannot be negative'],
    },
    timeSlots: {
      type: [String],
      default: ['06:00 AM - 08:00 AM', '08:00 AM - 10:00 AM', '05:00 PM - 07:00 PM'],
    },
    durationMinutes: {
      type: Number,
      default: 60,
      min: [15, 'Duration must be at least 15 minutes'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

darshanServiceSchema.index({ temple: 1, type: 1, isActive: 1 });

module.exports = mongoose.model('DarshanService', darshanServiceSchema);
