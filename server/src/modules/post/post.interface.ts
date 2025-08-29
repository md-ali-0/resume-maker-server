export interface PostFilters {
    searchTerm?: string;
    status?: string;
    author?: string;
    category?: string;
    series?: string;
    tags?: string;
    featured?: boolean;
    publishedAt?: string;
    views?: number;
    delete?: string;
    select?: string;
    isDelete?: string;
    needProperty?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }