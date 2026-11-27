/**
 * StayFinder Listing Model
 * Defines property schema, location coordinates, pricing, guest capacities, and host relationship
 */

import mongoose from 'mongoose';

const listingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Listing title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [20, 'Description must be at least 20 characters'],
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    category: {
      type: String,
      enum: [
        'cabin',
        'beachfront',
        'mansion',
        'apartment',
        'villa',
        'countryside',
        'lakefront',
        'treehouse',
        'room',
        'heritage',
        'luxury',
        'mountains',
        'unique',
        'city',
      ],
      default: 'apartment',
      index: true,
    },
    location: {
      address: {
        type: String,
        required: [true, 'Street address is required'],
        trim: true,
      },
      city: {
        type: String,
        required: [true, 'City is required'],
        trim: true,
        index: true,
      },
      state: {
        type: String,
        trim: true,
        default: '',
      },
      country: {
        type: String,
        required: [true, 'Country is required'],
        trim: true,
        index: true,
      },
      postalCode: {
        type: String,
        trim: true,
        default: '',
      },
    },
    coordinates: {
      lat: {
        type: Number,
        required: [true, 'Latitude is required'],
        min: [-90, 'Latitude must be between -90 and 90'],
        max: [90, 'Latitude must be between -90 and 90'],
      },
      lng: {
        type: Number,
        required: [true, 'Longitude is required'],
        min: [-180, 'Longitude must be between -180 and 180'],
        max: [180, 'Longitude must be between -180 and 180'],
      },
    },
    pricePerNight: {
      type: Number,
      required: [true, 'Price per night is required'],
      min: [1, 'Price per night must be at least 1'],
      index: true,
    },
    baseCurrency: {
      type: String,
      default: 'INR',
      enum: ['INR', 'USD'],
    },
    cleaningFee: {
      type: Number,
      default: 65,
      min: [0, 'Cleaning fee cannot be negative'],
    },
    images: {
      type: [String],
      required: [true, 'At least one property image is required'],
      validate: {
        validator: function (val) {
          return Array.isArray(val) && val.length > 0;
        },
        message: 'A listing must have at least one image',
      },
    },
    amenities: {
      type: [String],
      default: [],
    },
    maxGuests: {
      type: Number,
      required: [true, 'Maximum guest capacity is required'],
      min: [1, 'Maximum guests must be at least 1'],
      max: [50, 'Maximum guests cannot exceed 50'],
      index: true,
    },
    capacity: {
      type: Number,
      min: [1, 'Capacity must be at least 1'],
      max: [50, 'Capacity cannot exceed 50'],
      default: function () {
        return this.maxGuests || 4;
      },
    },
    bedrooms: {
      type: Number,
      default: 1,
      min: 0,
    },
    beds: {
      type: Number,
      default: 1,
      min: 1,
    },
    bathrooms: {
      type: Number,
      default: 1,
      min: 0.5,
    },
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Host reference is required'],
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    approvalStatus: {
      type: String,
      enum: {
        values: ['pending', 'approved', 'rejected'],
        message: 'Listing approvalStatus must be pending, approved, or rejected',
      },
      default: 'approved',
      index: true,
    },
    rejectionReason: {
      type: String,
      default: '',
      trim: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewedAt: {
      type: Date,
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id;
        ret.capacity = ret.capacity || ret.maxGuests;
        ret.maxGuests = ret.maxGuests || ret.capacity;
        ret.baseCurrency = ret.baseCurrency || 'INR';
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        ret.id = ret._id;
        ret.capacity = ret.capacity || ret.maxGuests;
        ret.maxGuests = ret.maxGuests || ret.capacity;
        ret.baseCurrency = ret.baseCurrency || 'INR';
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

listingSchema.pre('validate', function () {
  if (this.capacity && !this.maxGuests) {
    this.maxGuests = this.capacity;
  }
  if (this.maxGuests && !this.capacity) {
    this.capacity = this.maxGuests;
  }
});

// Compound indexes for performant search & filtering
listingSchema.index({ 'location.city': 1, pricePerNight: 1 });
listingSchema.index({ pricePerNight: 1, maxGuests: 1 });

const Listing = mongoose.models.Listing || mongoose.model('Listing', listingSchema);

export default Listing;
