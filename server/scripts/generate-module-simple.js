#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

// Colors for console output
const colors = {
  reset: "\x1b[0m",
  bright: "\x1b[1m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  white: "\x1b[37m"
};

// Helper functions
const toPascalCase = (str) => str.charAt(0).toUpperCase() + str.slice(1);
const toCamelCase = (str) => str.charAt(0).toLowerCase() + str.slice(1);
const toKebabCase = (str) => str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();

// Console helpers
const log = (message, color = colors.reset) => console.log(`${color}${message}${colors.reset}`);
const error = (message) => log(`❌ ${message}`, colors.red);
const success = (message) => log(`✅ ${message}`, colors.green);
const info = (message) => log(`ℹ️  ${message}`, colors.blue);

// Get module name from command line arguments
const moduleName = process.argv[2];

if (!moduleName) {
  error("Usage: node scripts/generate-module-simple.js <module-name>");
  process.exit(1);
}

const pascalCaseName = toPascalCase(moduleName);
const camelCaseName = toCamelCase(moduleName);
const modulePath = path.join(__dirname, "../src/modules", camelCaseName);

// Check if module already exists
if (fs.existsSync(modulePath)) {
  error(`Module '${camelCaseName}' already exists at ${modulePath}`);
  process.exit(1);
}

// Create module directory
fs.mkdirSync(modulePath, { recursive: true });

log(`🚀 Generating module: ${pascalCaseName}`, colors.bright + colors.cyan);

// Templates
const templates = {
  controller: `import { BaseController } from "@core/base.controller";
import { ${pascalCaseName}Service } from "./${camelCaseName}.service";
import type { ${pascalCaseName} } from "@prisma/client";
import { successResponse } from "@core/response.util";
import { HTTP_STATUS } from "@config/constants";
import { validate } from "@middlewares/validation.middleware";
import { create${pascalCaseName}Schema, update${pascalCaseName}Schema, ${camelCaseName}IdSchema } from "./${camelCaseName}.validation";

export class ${pascalCaseName}Controller extends BaseController<${pascalCaseName}> {
  private ${camelCaseName}Service: ${pascalCaseName}Service;

  constructor() {
    const ${camelCaseName}Service = new ${pascalCaseName}Service();
    super(${camelCaseName}Service);
    this.${camelCaseName}Service = ${camelCaseName}Service;
  }

  // Custom controller methods can be added here
  // Example:
  // customMethod = this.catchAsync(async (req, res) => {
  //   const result = await this.${camelCaseName}Service.customMethod(req.params.id);
  //   successResponse(res, "Custom operation successful", result, HTTP_STATUS.OK);
  // });
}
`,

  service: `import { BaseService } from "@core/base.service";
import type { ${pascalCaseName} } from "@prisma/client";
import type { PaginatedResult, PaginationOptions } from "@utils/pagination.util";
import type { Prisma } from "@prisma/client";
import { Create${pascalCaseName}Input, Update${pascalCaseName}Input } from "./${camelCaseName}.validation";
import { clearCache } from "@middlewares/cache.middleware";
import prisma from "@config/db";

export class ${pascalCaseName}Service extends BaseService<${pascalCaseName}> {
  constructor() {
    super(prisma.${camelCaseName});
  }

  async create${pascalCaseName}(data: Create${pascalCaseName}Input, userId?: string, ipAddress?: string, userAgent?: string): Promise<${pascalCaseName}> {
    const record = await this.create(data, userId, ipAddress, userAgent);
    await clearCache(\`/api/v1/${camelCaseName}s*\`);
    return record;
  }

  async update${pascalCaseName}(id: string, data: Update${pascalCaseName}Input, userId?: string, ipAddress?: string, userAgent?: string): Promise<${pascalCaseName}> {
    const record = await this.update(id, data, userId, ipAddress, userAgent);
    await clearCache(\`/api/v1/${camelCaseName}s*\`);
    return record;
  }

  async getAll${pascalCaseName}s(
    options?: {
      pagination?: PaginationOptions;
      search?: string;
      filters?: Record<string, any>;
    },
    includeDeleted = false,
  ): Promise<PaginatedResult<${pascalCaseName}>> {
    const { page = 1, limit = 10 } = options?.pagination || {};
    const skip = (page - 1) * limit;

    const whereClause: Prisma.${pascalCaseName}WhereInput = {
      AND: [
        options?.search
          ? {
              OR: [
                { id: { contains: options.search, mode: "insensitive" } },
              ],
            }
          : {},
        ...(options?.filters || {}),
      ],
    };

    const [records, totalItems] = await Promise.all([
      this.findAll(
        {
          where: whereClause,
          orderBy: { createdAt: "desc" },
          skip,
          take: limit,
        },
        includeDeleted,
      ),
      this.count(whereClause, includeDeleted),
    ]);

    return {
      data: records,
      pagination: {
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
        currentPage: page,
        itemsPerPage: limit,
      },
    };
  }
}
`,

  routes: `import { Router } from "express";
import { ${pascalCaseName}Controller } from "./${camelCaseName}.controller";
import { authenticate, authorizePermissions } from "@middlewares/auth.middleware";
import { csrfProtection } from "@middlewares/csrf.middleware";
import { cacheMiddleware } from "@middlewares/cache.middleware";
import { validate } from "@middlewares/validation.middleware";
import { create${pascalCaseName}Schema, update${pascalCaseName}Schema, ${camelCaseName}IdSchema } from "./${camelCaseName}.validation";

export class ${pascalCaseName}Routes {
  public router: Router;
  private ${camelCaseName}Controller: ${pascalCaseName}Controller;

  constructor() {
    this.router = Router();
    this.${camelCaseName}Controller = new ${pascalCaseName}Controller();
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // All routes require authentication
    this.router.use(authenticate);

    // Create ${pascalCaseName}
    this.router.post(
      "/",
      csrfProtection,
      authorizePermissions("${camelCaseName}:create"),
      validate(create${pascalCaseName}Schema, "body"),
      this.${camelCaseName}Controller.create,
    );

    // Get all ${camelCaseName}s (with caching)
    this.router.get(
      "/",
      authorizePermissions("${camelCaseName}:read"),
      cacheMiddleware(60),
      this.${camelCaseName}Controller.getAll,
    );

    // Get ${camelCaseName} by ID (with caching)
    this.router.get(
      "/:id",
      authorizePermissions("${camelCaseName}:read"),
      validate(${camelCaseName}IdSchema, "params"),
      cacheMiddleware(60),
      this.${camelCaseName}Controller.getById,
    );

    // Update ${pascalCaseName}
    this.router.put(
      "/:id",
      csrfProtection,
      authorizePermissions("${camelCaseName}:update"),
      validate(${camelCaseName}IdSchema, "params"),
      validate(update${pascalCaseName}Schema, "body"),
      this.${camelCaseName}Controller.update,
    );

    // Soft Delete ${pascalCaseName}
    this.router.delete(
      "/:id",
      csrfProtection,
      authorizePermissions("${camelCaseName}:delete"),
      validate(${camelCaseName}IdSchema, "params"),
      this.${camelCaseName}Controller.softDelete,
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
`,

  validation: `import { z } from "zod";

export const ${camelCaseName}IdSchema = z.object({
  id: z.string().uuid("Invalid ${camelCaseName} ID format"),
});

export const create${pascalCaseName}Schema = z.object({
  // Add your fields here
  // Example:
  // name: z.string().min(1, "Name is required"),
  // description: z.string().optional(),
  // price: z.number().positive("Price must be positive"),
});

export const update${pascalCaseName}Schema = create${pascalCaseName}Schema.partial();

export type Create${pascalCaseName}Input = z.infer<typeof create${pascalCaseName}Schema>;
export type Update${pascalCaseName}Input = z.infer<typeof update${pascalCaseName}Schema>;
`,

  index: `export { ${pascalCaseName}Controller } from "./${camelCaseName}.controller";
export { ${pascalCaseName}Service } from "./${camelCaseName}.service";
export { ${pascalCaseName}Routes } from "./${camelCaseName}.routes";
export * from "./${camelCaseName}.validation";
`,

  readme: `# ${pascalCaseName} Module

Generated module for ${camelCaseName} management.

## API Endpoints

### Create ${pascalCaseName}
\`POST /api/v1/${camelCaseName}s\`

**Permissions Required:** \`${camelCaseName}:create\`

### Get All ${pascalCaseName}s
\`GET /api/v1/${camelCaseName}s\`

**Permissions Required:** \`${camelCaseName}:read\`

**Query Parameters:**
- \`page\` (number): Page number (default: 1)
- \`limit\` (number): Items per page (default: 10)
- \`search\` (string): Search term

### Get ${pascalCaseName} by ID
\`GET /api/v1/${camelCaseName}s/:id\`

**Permissions Required:** \`${camelCaseName}:read\`

### Update ${pascalCaseName}
\`PUT /api/v1/${camelCaseName}s/:id\`

**Permissions Required:** \`${camelCaseName}:update\`

### Delete ${pascalCaseName}
\`DELETE /api/v1/${camelCaseName}s/:id\`

**Permissions Required:** \`${camelCaseName}:delete\`

## Next Steps

1. Add your Prisma model to \`prisma/schema.prisma\`
2. Run \`npx prisma migrate dev --name add_${camelCaseName}_module\`
3. Add routes to \`src/routes/index.ts\`
4. Add permissions to \`prisma/seed.ts\`
5. Run \`npm run prisma:seed\`
`
};

// Write files
const fileTypes = ['controller', 'service', 'routes', 'validation', 'index', 'readme'];
const fileExtensions = {
  controller: 'controller.ts',
  service: 'service.ts', 
  routes: 'routes.ts',
  validation: 'validation.ts',
  index: 'index.ts',
  readme: 'README.md'
};

for (const type of fileTypes) {
  const fileName = `${camelCaseName}.${fileExtensions[type]}`;
  const filePath = path.join(modulePath, fileName);
  fs.writeFileSync(filePath, templates[type]);
  success(`Created: ${fileName}`);
}

// Create test file
const testPath = path.join(__dirname, "../tests/unit", camelCaseName);
fs.mkdirSync(testPath, { recursive: true });

const testTemplate = `import { ${pascalCaseName}Service } from "@modules/${camelCaseName}/${camelCaseName}.service";

describe("${pascalCaseName}Service", () => {
  let ${camelCaseName}Service: ${pascalCaseName}Service;

  beforeEach(() => {
    ${camelCaseName}Service = new ${pascalCaseName}Service();
  });

  describe("create${pascalCaseName}", () => {
    it("should create a new ${camelCaseName}", async () => {
      const createData = {
        // Add test data here
      };

      const result = await ${camelCaseName}Service.create${pascalCaseName}(createData);

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
    });
  });

  describe("getAll${pascalCaseName}s", () => {
    it("should return paginated ${camelCaseName}s", async () => {
      const result = await ${camelCaseName}Service.getAll${pascalCaseName}s({
        pagination: { page: 1, limit: 10 }
      });

      expect(result).toBeDefined();
      expect(result.data).toBeDefined();
      expect(result.pagination).toBeDefined();
    });
  });
});
`;

fs.writeFileSync(path.join(testPath, `${camelCaseName}.service.test.ts`), testTemplate);
success(`Created: tests/unit/${camelCaseName}/${camelCaseName}.service.test.ts`);

log(`
🎉 Module '${pascalCaseName}' generated successfully!

📁 Generated files:
  📄 src/modules/${camelCaseName}/${camelCaseName}.controller.ts
  📄 src/modules/${camelCaseName}/${camelCaseName}.service.ts
  📄 src/modules/${camelCaseName}/${camelCaseName}.routes.ts
  📄 src/modules/${camelCaseName}/${camelCaseName}.validation.ts
  📄 src/modules/${camelCaseName}/index.ts
  📄 src/modules/${camelCaseName}/README.md
  📄 tests/unit/${camelCaseName}/${camelCaseName}.service.test.ts

🚀 Next steps:
1. Add your Prisma model to 'prisma/schema.prisma'
2. Run: npx prisma migrate dev --name add_${camelCaseName}_module
3. Add routes to 'src/routes/index.ts'
4. Add permissions to 'prisma/seed.ts'
5. Run: npm run prisma:seed
6. Test: npm run test

📚 For interactive module generation, use: npm run generate:module
`, colors.bright + colors.green); 