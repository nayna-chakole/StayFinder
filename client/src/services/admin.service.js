import api from './api.js';

export const adminService = {
  /**
   * Fetch all host applications with optional status filter
   * @param {string} status 'all' | 'pending' | 'approved' | 'rejected'
   */
  getHostApplications: async (status = 'all') => {
    const res = await api.get(`/admin/hosts?status=${encodeURIComponent(status)}`);
    return res.data;
  },

  /**
   * Update host approval status
   * @param {string} userId
   * @param {'pending' | 'approved' | 'rejected'} hostStatus
   * @param {string} [rejectionReason]
   */
  updateHostStatus: async (userId, hostStatus, rejectionReason) => {
    const res = await api.patch(`/admin/hosts/${userId}/status`, { hostStatus, rejectionReason });
    return res.data;
  },

  /**
   * Fetch detailed 12-step host applications with property and photo info
   * @param {string} status 'all' | 'pending' | 'approved' | 'rejected'
   */
  getApplications: async (status = 'all') => {
    const res = await api.get(`/admin/applications?status=${encodeURIComponent(status)}`);
    return res.data;
  },

  /**
   * Approve application and activate listing
   * @param {string} applicationId
   */
  approveApplication: async (applicationId) => {
    const res = await api.patch(`/admin/applications/${applicationId}/approve`);
    return res.data;
  },

  /**
   * Reject application with mandatory explanation
   * @param {string} applicationId
   * @param {string} rejectionReason
   */
  rejectApplication: async (applicationId, rejectionReason, rejectIdentity = false) => {
    const res = await api.patch(`/admin/applications/${applicationId}/reject`, {
      rejectionReason,
      rejectIdentity,
    });
    return res.data;
  },

  /**
   * Verify or reject a host user's identity verification status
   */
  verifyHostIdentity: async (userId, status, rejectionReason = '') => {
    const res = await api.patch(`/admin/hosts/${userId}/identity`, { status, rejectionReason });
    return res.data;
  },

  /**
   * Verify or reject an application's identity verification status
   */
  verifyApplicationIdentity: async (applicationId, status, rejectionReason = '') => {
    const res = await api.patch(`/admin/applications/${applicationId}/identity`, {
      status,
      rejectionReason,
    });
    return res.data;
  },

  /**
   * Fetch private identity verification document blob (Admin-only)
   */
  fetchAdminIdentityDocumentBlob: async (filename) => {
    return await api.get(`/admin/identity-document/${encodeURIComponent(filename)}`, {
      responseType: 'blob',
    });
  },

  /**
   * List property listings for moderation review
   */
  getAdminListings: async (status = 'all') => {
    const res = await api.get(`/admin/listings?status=${encodeURIComponent(status)}`);
    return res.data;
  },

  /**
   * Approve a property listing for public search
   */
  approveListing: async (listingId) => {
    const res = await api.patch(`/admin/listings/${listingId}/approve`);
    return res.data;
  },

  /**
   * Reject a property listing with mandatory reason
   */
  rejectListing: async (listingId, rejectionReason) => {
    const res = await api.patch(`/admin/listings/${listingId}/reject`, { rejectionReason });
    return res.data;
  },
};

export default adminService;

