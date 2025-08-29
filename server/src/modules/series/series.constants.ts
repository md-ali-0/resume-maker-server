export const SERIES_SEARCHABLE_FIELDS = ['name', 'description', 'slug'];

export const SERIES_FILTERABLE_FIELDS = [
  'searchTerm',
  'status',
  'author',
  'delete',
  'select',
  'isDelete',
  'needProperty',
];

export const SERIES_STATUS = ['ACTIVE', 'INACTIVE'];

export const ENUM_YN = {
    YES: 'YES',
    NO: 'NO',
  } as const;
  