const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    bookingCode: {
      type: String,
      required: [true, 'Booking reference code is required'],
      unique: true,
      trim: true,
    },
    devotee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Devotee reference is required'],
    },
    temple: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Temple',
      required: [true, 'Temple reference is required'],
    },
    darshanService: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DarshanService',
      required: [true, 'Darshan service reference is required'],
    },
    darshanType: {
      type: String,
      enum: ['Normal', 'VIP', 'Special', 'Aarti'],
      required: [true, 'Darshan type is required'],
    },
    darshanDate: {
      type: Date,
      required: [true, 'Darshan date is required'],
    },
    timeSlot: {
      type: String,
      required: [true, 'Darshan time slot is required'],
      trim: true,
    },
    devoteeDetails: {
      fullName: {
        type: String,
        required: [true, 'Primary devotee name is required'],
        trim: true,
      },
      email: {
        type: String,
        required: [true, 'Devotee email is required'],
        lowercase: true,
        trim: true,
      },
      phone: {
        type: String,
        required: [true, 'Devotee phone number is required'],
        trim: true,
      },
      age: {
        type: Number,
        min: [1, 'Age must be positive'],
        max: [120, 'Please enter a valid age'],
      },
      idProofType: {
        type: String,
        enum: ['Aadhaar', 'Passport', 'Voter ID', 'Driving License', 'PAN'],
        default: 'Aadhaar',
      },
      idProofNumber: {
        type: String,
        trim: true,
      },
    },
    ticketQuantity: {
      type: Number,
      required: [true, 'Ticket quantity is required'],
      min: [1, 'At least 1 ticket is required'],
      max: [20, 'Maximum 20 tickets allowed per booking'],
    },
    pricePerTicket: {
      type: Number,
      required: true,
      min: 0,
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    convenienceCharge: {
      type: Number,
      required: true,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    isFreeBooking: {
      type: Boolean,
      default: false,
    },
    bookingType: {
      type: String,
      enum: ['Free', 'Paid'],
      default: 'Paid',
    },
    status: {
      type: String,
      enum: ['PendingPayment', 'Confirmed', 'PaymentFailed', 'Cancelled', 'Completed'],
      default: 'PendingPayment',
    },
    payment: {
      mode: {
        type: String,
        enum: ['free', 'razorpay_test'],
        default: 'free',
      },
      paymentStatus: {
        type: String,
        enum: ['NotRequired', 'Pending', 'Paid', 'Failed', 'Cancelled'],
        default: 'NotRequired',
      },
      gateway: {
        type: String,
        enum: ['none', 'razorpay'],
        default: 'none',
      },
      currency: {
        type: String,
        uppercase: true,
        trim: true,
        default: 'INR',
      },
      preferredMethod: {
        type: String,
        enum: ['all', 'upi', 'debit_card', 'credit_card', 'netbanking', 'wallet', 'emi', 'paylater'],
        default: 'all',
      },
      method: {
        type: String,
        enum: ['', 'upi', 'debit_card', 'credit_card', 'card', 'netbanking', 'wallet', 'emi', 'paylater', 'other'],
        default: '',
      },
      methodLabel: {
        type: String,
        trim: true,
        default: '',
      },
      methodDetails: {
        vpa: { type: String, trim: true, default: '' },
        bank: { type: String, trim: true, default: '' },
        wallet: { type: String, trim: true, default: '' },
        cardNetwork: { type: String, trim: true, default: '' },
        cardType: { type: String, trim: true, default: '' },
        cardLast4: { type: String, trim: true, default: '' },
      },
      razorpayOrderId: {
        type: String,
        trim: true,
      },
      razorpayPaymentId: {
        type: String,
        trim: true,
      },
      razorpaySignature: {
        type: String,
        trim: true,
      },
      amountPaid: {
        type: Number,
        min: 0,
        default: 0,
      },
      paidAt: {
        type: Date,
        default: null,
      },
      failureCode: {
        type: String,
        trim: true,
        default: '',
      },
      failureReason: {
        type: String,
        trim: true,
        default: '',
      },
      webhookVerified: {
        type: Boolean,
        default: false,
      },
    },
    qrPayload: {
      type: String,
      trim: true,
    },
    verificationToken: {
      type: String,
      trim: true,
    },
    clientRequestId: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

bookingSchema.index({ devotee: 1, createdAt: -1 });
bookingSchema.index({ temple: 1, darshanDate: 1 });
bookingSchema.index({ devotee: 1, clientRequestId: 1 }, { unique: true, sparse: true });
bookingSchema.index({ 'payment.razorpayOrderId': 1 }, { unique: true, sparse: true });
bookingSchema.index({ 'payment.razorpayPaymentId': 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Booking', bookingSchema);
