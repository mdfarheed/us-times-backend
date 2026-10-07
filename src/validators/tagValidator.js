const { z } = require('zod');

const tagSeo = z.object({ metaTitle: z.string().max(160), metaDescription: z.string().max(320), noindex: z.boolean() }).partial();
const createTagSchema = z.object({ name: z.string().trim().min(1).max(60), slug: z.string().trim().max(80).optional(), description: z.string().max(500).optional(), seo: tagSeo.optional() });
const updateTagSchema = createTagSchema.partial();

module.exports = { createTagSchema, updateTagSchema };
