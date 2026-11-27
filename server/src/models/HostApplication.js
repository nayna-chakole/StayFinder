/**
 * StayFinder HostApplication Model
 * Stores comprehensive 12-step host onboarding application submissions,
 * property details, photographs, house rules, pricing, applicant contact info,
 * and administrator review statuses.
 */

import mongoose from 'mongoose';

const hostApplicationSchema = new mongoose.Schema(
  {
    applicant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Applicant user reference is required'],
      index: true,
    },
    propertyType: {
      type: String,
      required: [true, 'Property type is required'],
      trim: true,
      default: 'apartment',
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
      },
      state: {
        type: String,
        default: '',
        trim: true,
      },
      country: {
        type: String,
        required: [true, 'Country is required'],
        trim: true,
      },
      zipCode: {
        type: String,
        default: '',
        trim: true,
      },
      coordinates: {
        lat: {
          type: Number,
          default: 0,
        },
        lng: {
          type: Number,
          default: 0,
        },
      },
    },
    capacity: {
      maxGuests: {
        type: Number,
        required: [true, 'Maximum guest capacity is required'],
        min: [1, 'Must accommodate at least 1 guest'],
        default: 2,
      },
      bedrooms: {
        type: Number,
        required: [true, 'Bedrooms count is required'],
        min: [1, 'Must have at least 1 bedroom'],
        default: 1,
      },
      beds: {
        type: Number,
        required: [true, 'Beds count is required'],
        min: [1, 'Must have at least 1 bed'],
        default: 1,
      },
      bathrooms: {
        type: Number,
        required: [true, 'Bathrooms count is required'],
        min: [0.5, 'Must have at least 0.5 bathrooms'],
        default: 1,
      },
    },
    amenities: {
      type: [String],
      default: [],
    },
    images: {
      type: [String],
      validate: {
        validator(val) {
          return Array.isArray(val) && val.length > 0;
        },
        message: 'At least one property photograph is required',
      },
    },
    title: {
      type: String,
      required: [true, 'Property title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Property description is required'],
      trim: true,
      minlength: [20, 'Description must be at least 20 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    houseRules: {
      checkInTime: {
        type: String,
        default: '15:00',
      },
      checkOutTime: {
        type: String,
        default: '11:00',
      },
      petsAllowed: {
        type: Boolean,
        default: false,
      },
      smokingAllowed: {
        type: Boolean,
        default: false,
      },
      partiesAllowed: {
        type: Boolean,
        default: false,
      },
      additionalRules: {
        type: String,
        default: '',
        maxlength: 500,
      },
    },
    cancellationPolicy: {
      type: String,
      enum: {
        values: ['flexible', 'moderate', 'strict'],
        message: 'Cancellation policy must be flexible, moderate, or strict',
      },
      default: 'flexible',
    },
    pricing: {
      pricePerNight: {
        type: Number,
        required: [true, 'Nightly rate is required'],
        min: [10, 'Price per night must be at least $10'],
      },
      cleaningFee: {
        type: Number,
        default: 0,
        min: [0, 'Cleaning fee cannot be negative'],
      },
      currency: {
        type: String,
        default: 'USD',
      },
    },
    contactInfo: {
      fullName: {
        type: String,
        required: [true, 'Host contact name is required'],
        trim: true,
      },
      phone: {
        type: String,
        required: [true, 'Host phone number is required'],
        trim: true,
      },
      email: {
        type: String,
        required: [true, 'Host contact email is required'],
        trim: true,
      },
      preferredContact: {
        type: String,
        enum: ['email', 'phone', 'sms', 'any'],
        default: 'any',
      },
      emergencyContact: {
        type: String,
        default: '',
      },
      hostStory: {
        type: String,
        default: '',
        maxlength: 1000,
      },
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'approved', 'rejected'],
        message: 'Status must be pending, approved, or rejected',
      },
      default: 'pending',
      index: true,
    },
    rejectionReason: {
      type: String,
      default: '',
      trim: true,
    },
    identityVerification: {
      status: {
        type: String,
        enum: ['none', 'pending', 'verified', 'rejected'],
        default: 'none',
      },
      legalName: {
        type: String,
        default: '',
        trim: true,
      },
      documentType: {
        type: String,
        enum: ['', 'passport', 'drivers_license', 'national_id'],
        default: '',
      },
      documentNumberLast4: {
        type: String,
        default: '',
        trim: true,
      },
      issuingCountry: {
        type: String,
        default: '',
        trim: true,
      },
      documentFile: {
        type: String,
        default: '',
      },
      documentOriginalName: {
        type: String,
        default: '',
      },
      submittedAt: {
        type: Date,
      },
      verifiedAt: {
        type: Date,
      },
      rejectionReason: {
        type: String,
        default: '',
        trim: true,
      },
    },
    createdListing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Listing',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

const HostApplication =
  mongoose.models.HostApplication ||
  mongoose.model('HostApplication', hostApplicationSchema);

export default HostApplication;
