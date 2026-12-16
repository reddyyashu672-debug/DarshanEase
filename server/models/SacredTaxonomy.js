const mongoose = require('mongoose');

const sacredTaxonomySchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: ['religion', 'category'],
      required: [true, 'Taxonomy kind (religion or category) is required'],
    },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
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

sacredTaxonomySchema.index({ kind: 1, slug: 1 }, { unique: true });

module.exports = mongoose.model('SacredTaxonomy', sacredTaxonomySchema);
