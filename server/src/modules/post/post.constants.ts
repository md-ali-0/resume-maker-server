export const POST_SEARCHABLE_FIELDS = ['title', 'content', 'slug', 'metaTitle', 'metaDescription'];

export const POST_FILTERABLE_FIELDS = [
  'searchTerm',
  'status',
  'author',
  'category',
  'series',
  'tags',
  'featured',
  'publishedAt',
  'views',
  'delete',
  'select',
  'isDelete',
  'needProperty',
];

export const POST_TYPES = ['draft', 'published', 'archived', 'scheduled'];
export const POST_STATUS = ['DRAFT', 'PUBLISHED', 'ARCHIVED', 'SCHEDULED'];

export const ENUM_STATUS = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  ARCHIVED: 'ARCHIVED',
  SCHEDULED: 'SCHEDULED',
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
} as const;

export const ENUM_YN = {
  YES: 'YES',
  NO: 'NO',
} as const;
