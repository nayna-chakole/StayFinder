/**
 * StayFinder User Model
 * Defines user schema, role validation, password hashing, and authentication methods
 */

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [50, 'Name cannot exceed 50 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [
        /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/,
        'Please provide a valid email address',
      ],
      index: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false, // Omit by default from query results for security
    },
    role: {
      type: String,
      enum: {
        values: ['guest', 'host', 'admin'],
        message: 'Role must be guest, host, or admin',
      },
      default: 'guest',
    },
    hostStatus: {
      type: String,
      enum: {
        values: ['none', 'pending', 'approved', 'rejected'],
        message: 'hostStatus must be none, pending, approved, or rejected',
      },
      default: 'none',
    },
    avatar: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      maxlength: [500, 'Bio cannot exceed 500 characters'],
      default: '',
    },
    wishlist: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Listing',
      },
    ],
    resetPasswordToken: {
      type: String,
      select: false,
    },
    resetPasswordExpire: {
      type: Date,
      select: false,
    },
    resetPasswordOtpHash: {
      type: String,
      select: false,
    },
    resetPasswordOtpExpire: {
      type: Date,
      select: false,
    },
    resetPasswordOtpAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    resetPasswordOtpLastSent: {
      type: Date,
      select: false,
    },
    rejectionReason: {
      type: String,
      default: '',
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
        select: false,
      },
      documentType: {
        type: String,
        enum: ['', 'passport', 'drivers_license', 'national_id'],
        default: '',
        select: false,
      },
      documentLast4: {
        type: String,
        default: '',
        select: false,
      },
      issuingCountry: {
        type: String,
        default: '',
        select: false,
      },
      documentFile: {
        type: String,
        default: '',
        select: false,
      },
      documentOriginalName: {
        type: String,
        default: '',
        select: false,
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
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.passwordHash;
        delete ret.resetPasswordToken;
        delete ret.resetPasswordExpire;
        delete ret.resetPasswordOtpHash;
        delete ret.resetPasswordOtpExpire;
        delete ret.resetPasswordOtpAttempts;
        delete ret.resetPasswordOtpLastSent;
        if (ret.identityVerification && typeof ret.identityVerification === 'object') {
          delete ret.identityVerification.documentFile;
          delete ret.identityVerification.legalName;
          delete ret.identityVerification.documentLast4;
        }
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.passwordHash;
        delete ret.resetPasswordToken;
        delete ret.resetPasswordExpire;
        delete ret.resetPasswordOtpHash;
        delete ret.resetPasswordOtpExpire;
        delete ret.resetPasswordOtpAttempts;
        delete ret.resetPasswordOtpLastSent;
        if (ret.identityVerification && typeof ret.identityVerification === 'object') {
          delete ret.identityVerification.documentFile;
          delete ret.identityVerification.legalName;
          delete ret.identityVerification.documentLast4;
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Method to verify plaintext password against stored hash
userSchema.methods.matchPassword = async function (enteredPassword) {
  if (!this.passwordHash) {
    return false;
  }
  return await bcrypt.compare(enteredPassword, this.passwordHash);
};

// Static helper to hash passwords
userSchema.statics.hashPassword = async function (password) {
  const salt = await bcrypt.genSalt(12);
  return await bcrypt.hash(password, salt);
};

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default User;
