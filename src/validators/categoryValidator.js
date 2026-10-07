const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const image = z.object({ url: z.string().optional(), publicId: z.string().optional(), alt: z.string().optional(), width: z.number().optional(), height: z.number().optional() }).partial();
const seo = z.object({
  metaTitle: z.string().max(120).optional(),
  metaDescription: z.string().max(320).optional(),
  canonicalUrl: z.string().optional(),
  ogImage: image.optional(),
  noindex: z.boolean().optional(),
}).partial();

const base = {
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().max(120).optional(),
  description: z.string().max(1000).optional(),
  parent: objectId.nullable().optional(),
  isActive: z.boolean().optional(),
  showInMenu: z.boolean().optional(),
  color: z.string().max(20).optional(),
  image: image.optional(),
  icon: z.string().max(60).optional(),
  seo: seo.optional(),
};

const createCategorySchema = z.object(base);
const updateCategorySchema = z.object(base).partial();
const moveCategorySchema = z.object({ parent: objectId.nullable(), position: z.number().int().min(0).optional() });
const reorderSchema = z.object({ ids: z.array(objectId).min(1) });

module.exports = { createCategorySchema, updateCategorySchema, moveCategorySchema, reorderSchema, objectId };
