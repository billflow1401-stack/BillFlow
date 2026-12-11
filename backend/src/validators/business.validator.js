const { z } = require('zod');

const updateBusinessSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  ownerName: z.string().trim().max(200).optional().or(z.literal('')),
  tagline: z.string().trim().max(500).optional().or(z.literal('')),
  address: z.string().trim().max(500).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  pinCode: z.string().trim().max(10).optional(),
  country: z.string().trim().max(100).optional(),
  gstin: z.string()
    .trim()
    .toUpperCase()
    .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}$/, 'Invalid GSTIN format')
    .optional()
    .or(z.literal('')),
  pan: z.string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{5}\d{4}[A-Z]{1}$/, 'Invalid PAN format')
    .optional()
    .or(z.literal('')),
  phone: z.string().trim().max(25).optional().or(z.literal('')),
  alternatePhone: z.string().trim().max(25).optional().or(z.literal('')),
  email: z.string().trim().email('Invalid email format').optional().or(z.literal('')),
  website: z.string().trim().max(255).optional().or(z.literal('')),
  logoUrl: z.string().max(4000000).optional().or(z.literal('')),
  bankDetails: z.object({
    bankName: z.string().trim().max(200).optional(),
    accountNumber: z.string().trim().max(30).optional(),
    ifsc: z.string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Invalid IFSC format (11 chars, e.g. HDFC0001234)')
      .optional()
      .or(z.literal('')),
    branchName: z.string().trim().max(200).optional(),
    accountName: z.string().trim().max(200).optional(),
    upiId: z.string()
      .trim()
      .regex(/^[a-zA-Z0-9._-]{2,100}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/, 'Invalid UPI ID format (e.g. name@okicici)')
      .optional()
      .or(z.literal(''))
  }).optional(),
  invoiceSettings: z.object({
    prefix: z.string().trim().min(1).max(20).optional(),
    defaultDueDays: z.number().int().min(0).max(365).optional(),
    notes: z.string().max(2000).optional(),
    template: z.enum(['executive_minimal', 'classic_enterprise', 'compact_thermal']).optional(),
    accentColor: z.enum(['indigo', 'slate', 'emerald', 'amber', 'rose']).optional()
  }).optional(),
  signature: z.object({
    url: z.string().max(4000000).optional().or(z.literal('')),
    signerName: z.string().trim().max(200).optional().or(z.literal('')),
    designation: z.string().trim().max(200).optional().or(z.literal(''))
  }).optional(),
  seal: z.object({
    url: z.string().max(4000000).optional().or(z.literal(''))
  }).optional()
}).strict();

module.exports = { updateBusinessSchema };
