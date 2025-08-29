export const CATEGORY_SEARCHABLE_FIELDS = ['name', 'description', 'slug'];

export const CATEGORY_FILTERABLE_FIELDS = [
  'searchTerm',
  'status',
  'parent',
  'delete',
  'select',
  'isDelete',
  'needProperty',
];

export const CATEGORY_STATUS = ['ACTIVE', 'INACTIVE'];

export const ENUM_YN = {
    YES: 'YES',
    NO: 'NO',
  } as const;
  