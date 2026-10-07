const { z } = require('zod');

const img = z.object({ url: z.string().optional(), publicId: z.string().optional(), alt: z.string().optional() }).partial();

const settingsSchema = z.object({
  siteName: z.string().min(1).max(80),
  tagline: z.string().max(160),
  logo: img,
  favicon: img,
  titleTemplate: z.string().max(120).refine((v) => v.includes('%title%'), 'Template must contain %title%'),
  defaultMetaDescription: z.string().max(320),
  defaultOgImage: img,
  social: z.object({ twitter: z.string(), facebook: z.string(), instagram: z.string(), linkedin: z.string(), youtube: z.string() }).partial(),
  googleAnalyticsId: z.string().max(40),
  googleVerification: z.string().max(120),
  bingVerification: z.string().max(120),
  robotsTxt: z.string().max(10000),
  headerScripts: z.string().max(20000),
  footerScripts: z.string().max(20000),
  organization: z.object({ name: z.string(), legalName: z.string(), logoUrl: z.string(), foundingDate: z.string(), sameAs: z.array(z.string()) }).partial(),
  reviewMode: z.boolean(),
  tagNoindexThreshold: z.number().int().min(0).max(100),
  pages: z.array(z.object({ _id: z.string().optional(), title: z.string().min(1), slug: z.string().optional(), content: z.string().optional(), metaDescription: z.string().optional(), isPublished: z.boolean().optional() })),
}).partial();

const redirectSchema = z.object({ fromPath: z.string().min(1).max(500), toPath: z.string().min(1).max(1000), statusCode: z.union([z.literal(301), z.literal(302)]).optional() });
const redirectUpdateSchema = redirectSchema.partial();
const csvSchema = z.object({ csv: z.string().min(1).max(500000) });

module.exports = { settingsSchema, redirectSchema, redirectUpdateSchema, csvSchema };
