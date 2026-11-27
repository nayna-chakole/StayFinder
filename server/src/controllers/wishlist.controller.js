/**
 * StayFinder Wishlist Controller
 * Manages persistent saved accommodations in MongoDB associated with authenticated users
 */

import mongoose from 'mongoose';
import User from '../models/User.js';
import Listing from '../models/Listing.js';

/**
 * Get authenticated user's saved wishlist listings
 * GET /api/wishlist
 */
export const getWishlist = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate({
      path: 'wishlist',
      populate: {
        path: 'host',
        select: 'name avatar',
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found',
      });
    }

    // Filter out null references gracefully (e.g. if a listing was deleted)
    const validWishlist = (user.wishlist || []).filter(
      (item) => item !== null && (item._id || item.id)
    );

    // If any null references were detected, asynchronously sanitize the user's wishlist
    if (validWishlist.length !== (user.wishlist || []).length) {
      const validIds = validWishlist.map((item) => item._id || item.id);
      await User.findByIdAndUpdate(req.user._id, { wishlist: validIds });
    }

    res.status(200).json({
      success: true,
      data: {
        wishlist: validWishlist,
        total: validWishlist.length,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Add a property to authenticated user's wishlist
 * POST /api/wishlist/:listingId
 */
export const addToWishlist = async (req, res, next) => {
  try {
    const { listingId } = req.params;

    if (!listingId || !mongoose.Types.ObjectId.isValid(listingId)) {
      return res.status(400).json({
        success: false,
        message: 'A valid property listing ID is required',
      });
    }

    const listing = await Listing.findById(listingId);
    if (!listing) {
      return res.status(404).json({
        success: false,
        message: `Listing not found with ID: ${listingId}`,
      });
    }

    // Use $addToSet to guarantee idempotency and prevent duplicates
    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { wishlist: listingId },
    });

    res.status(200).json({
      success: true,
      message: 'Listing successfully saved to your wishlist',
      data: {
        listingId,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Remove a property from authenticated user's wishlist
 * DELETE /api/wishlist/:listingId
 */
export const removeFromWishlist = async (req, res, next) => {
  try {
    const { listingId } = req.params;

    if (!listingId || !mongoose.Types.ObjectId.isValid(listingId)) {
      return res.status(400).json({
        success: false,
        message: 'A valid property listing ID is required',
      });
    }

    // Use $pull to safely remove reference
    await User.findByIdAndUpdate(req.user._id, {
      $pull: { wishlist: listingId },
    });

    res.status(200).json({
      success: true,
      message: 'Listing removed from your wishlist',
      data: {
        listingId,
      },
    });
  } catch (err) {
    next(err);
  }
};
