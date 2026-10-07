const { z } = require('zod');

const loginSchema = z.object({ email: z.string().trim().email(), password: z.string().min(1) });
const forgotSchema = z.object({ email: z.string().trim().email() });
const resetSchema = z.object({ token: z.string().min(10), password: z.string().min(8, 'Password must be at least 8 characters') });

module.exports = { loginSchema, forgotSchema, resetSchema };
