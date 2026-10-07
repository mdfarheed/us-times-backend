const { z } = require('zod');
const { POST_STATUS_LIST, POST_TYPES, SCHEMA_TYPES } = require('../constants');
const { objectId } = require('./categoryValidator');

const image = z.object({
  url: z.string().optional(), publicId: z.string().optional(), alt: z.string().optional(), caption: z.string().optional(),
  credit: z.string().optional(), width: z.number().optional(), height: z.number().optional(),
}).partial();

const seo = z.object({
  metaTitle: z.string().max(160), metaDescription: z.string().max(320), focusKeyword: z.string().max(80), canonicalUrl: z.string(),
  ogTitle: z.string().max(160), ogDescription: z.string().max(320), ogImage: image, twitterCard: z.enum(['summary', 'summary_large_image']),
  noindex: z.boolean(), nofollow: z.boolean(), schemaType: z.enum(SCHEMA_TYPES),
  faq: z.array(z.object({ question: z.string(), answer: z.string() })).max(30),
}).partial();

const fields = {
  title: z.string().trim().min(1, 'Title is required').max(200),
  slug: z.string().trim().max(160).optional(),
  subtitle: z.string().max(300).optional(),
  excerpt: z.string().max(500).optional(),
  content: z.string().max(2_000_000).optional(),
  contentJson: z.any().optional(),
  featuredImage: image.optional(),
  category: objectId,
  additionalCategories: z.array(objectId).optional(),
  tags: z.array(objectId).optional(),
  author: objectId.optional(),
  coAuthors: z.array(objectId).optional(),
  type: z.enum(POST_TYPES).optional(),
  status: z.enum(POST_STATUS_LIST).optional(),
  scheduledAt: z.string().nullable().optional(),
  publishedAt: z.string().optional(),
  isFeatured: z.boolean().optional(),
  isBreaking: z.boolean().optional(),
  isPinned: z.boolean().optional(),
  seo: seo.optional(),
};

const createPostSchema = z.object(fields);
const updatePostSchema = z.object(fields).partial();
const statusSchema = z.object({ status: z.enum(POST_STATUS_LIST), scheduledAt: z.string().nullable().optional() });
const bulkSchema = z.object({ action: z.enum(['publish', 'unpublish', 'archive', 'move', 'delete']), ids: z.array(objectId).min(1).max(200), categoryId: objectId.optional() })
  .refine((d) => d.action !== 'move' || d.categoryId, { message: 'categoryId is required for move', path: ['categoryId'] });

module.exports = { createPostSchema, updatePostSchema, statusSchema, bulkSchema };
