const { z } = require('zod');
const { ROLE_LIST } = require('../constants');

const social = z.object({ twitter: z.string(), linkedin: z.string(), facebook: z.string(), instagram: z.string(), website: z.string() }).partial();
const avatar = z.object({ url: z.string().optional(), publicId: z.string().optional(), alt: z.string().optional() }).partial();

const createUserSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(ROLE_LIST),
  bio: z.string().max(1000).optional(),
  jobTitle: z.string().max(80).optional(),
  avatar: avatar.optional(),
  social: social.optional(),
  isActive: z.boolean().optional(),
});

const updateUserSchema = createUserSchema.partial().extend({ password: z.string().min(8).optional().or(z.literal('')), slug: z.string().optional() });

module.exports = { createUserSchema, updateUserSchema };
