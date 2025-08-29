#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const readline = require("readline");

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
const toSnakeCase = (str) => str.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();

// Create readline interface
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Question helper
const question = (query) => new Promise((resolve) => rl.question(query, resolve));

// Console helpers
const log = (message, color = colors.reset) => console.log(`${color}${message}${colors.reset}`);
const error = (message) => log(`❌ ${message}`, colors.red);
const success = (message) => log(`✅ ${message}`, colors.green);
const info = (message) => log(`ℹ️  ${message}`, colors.blue);
const warning = (message) => log(`⚠️  ${message}`, colors.yellow);

// Module configuration
class ModuleConfig {
  constructor() {
    this.name = "";
    this.description = "";
    this.fields = [];
    this.hasSoftDelete = false;
    this.hasAuditLogs = false;
    this.hasRelations = false;
    this.relations = [];
    this.generateTests = false;
    this.generateDocs = false;
    this.generateMigrations = false;
  }
}

// Field configuration
class FieldConfig {
  constructor(name, type, required = false, unique = false, description = "") {
    this.name = name;
    this.type = type;
    this.required = required;
    this.unique = unique;
    this.description = description;
  }
}

// Main CLI class
class ModuleGenerator {
  constructor() {
    this.config = new ModuleConfig();
  }

  async start() {
    try {
      log("🚀 Welcome to the Enhanced Module Generator!", colors.bright + colors.cyan);
      log("This tool will help you create a complete module with all necessary files.\n", colors.cyan);

      await this.collectModuleInfo();
      await this.collectFields();
      await this.collectOptions();
      await this.generateModule();
      await this.showNextSteps();

      success("Module generation completed successfully!");
    } catch (err) {
      error(`Generation failed: ${err.message}`);
      process.exit(1);
    } finally {
      rl.close();
    }
  }

  async collectModuleInfo() {
    log("\n📝 Module Information", colors.bright + colors.blue);
    
    // Module name
    this.config.name = await question("Enter module name (e.g., product, user-profile): ");
    if (!this.config.name) {
      throw new Error("Module name is required");
    }

    // Module description
    this.config.description = await question("Enter module description: ");
    
    log(`\nModule: ${this.config.name}`, colors.green);
    log(`Description: ${this.config.description}`, colors.cyan);
  }

  async collectFields() {
    log("\n🏗️  Module Fields", colors.bright + colors.blue);
    log("Let's define the fields for your module. Type 'done' when finished.\n", colors.cyan);

    const fieldTypes = [
      "String", "Int", "Float", "Boolean", "DateTime", 
      "Json", "Decimal", "BigInt", "Bytes"
    ];

    while (true) {
      const fieldName = await question("Field name (or 'done' to finish): ");
      if (fieldName.toLowerCase() === 'done') break;

      const fieldType = await question(`Field type (${fieldTypes.join(", ")}): `);
      if (!fieldTypes.includes(fieldType)) {
        warning(`Invalid type. Using String.`);
      }

      const required = (await question("Required? (y/N): ")).toLowerCase() === 'y';
      const unique = (await question("Unique? (y/N): ")).toLowerCase() === 'y';
      const description = await question("Field description: ");

      this.config.fields.push(new FieldConfig(
        fieldName, 
        fieldType, 
        required, 
        unique, 
        description
      ));

      success(`Added field: ${fieldName} (${fieldType})`);
    }

    // Add common fields
    this.config.fields.push(new FieldConfig("id", "String", true, true, "Unique identifier"));
    this.config.fields.push(new FieldConfig("createdAt", "DateTime", true, false, "Creation timestamp"));
    this.config.fields.push(new FieldConfig("updatedAt", "DateTime", true, false, "Last update timestamp"));
  }

  async collectOptions() {
    log("\n⚙️  Module Options", colors.bright + colors.blue);

    this.config.hasSoftDelete = (await question("Enable soft delete? (y/N): ")).toLowerCase() === 'y';
    if (this.config.hasSoftDelete) {
      this.config.fields.push(new FieldConfig("deletedAt", "DateTime", false, false, "Soft delete timestamp"));
    }

    this.config.hasAuditLogs = (await question("Enable audit logs? (y/N): ")).toLowerCase() === 'y';
    if (this.config.hasAuditLogs) {
      this.config.hasRelations = true;
      this.config.relations.push("auditLogs");
    }

    this.config.generateTests = (await question("Generate test files? (y/N): ")).toLowerCase() === 'y';
    this.config.generateDocs = (await question("Generate documentation? (y/N): ")).toLowerCase() === 'y';
    this.config.generateMigrations = (await question("Generate Prisma migration? (y/N): ")).toLowerCase() === 'y';
  }

  async generateModule() {
    const moduleName = this.config.name;
    const pascalCaseName = toPascalCase(moduleName);
    const camelCaseName = toCamelCase(moduleName);
    const kebabCaseName = toKebabCase(moduleName);
    const snakeCaseName = toSnakeCase(moduleName);

    const modulePath = path.join(__dirname, "../src/modules", camelCaseName);

    // Check if module already exists
    if (fs.existsSync(modulePath)) {
      const overwrite = (await question(`Module '${camelCaseName}' already exists. Overwrite? (y/N): `)).toLowerCase() === 'y';
      if (!overwrite) {
        throw new Error("Module generation cancelled");
      }
      fs.rmSync(modulePath, { recursive: true, force: true });
    }

    // Create module directory
    fs.mkdirSync(modulePath, { recursive: true });

    log(`\n📁 Generating module: ${pascalCaseName}`, colors.bright + colors.green);

    // Generate all files
    await this.generateController(camelCaseName, pascalCaseName, modulePath);
    await this.generateService(camelCaseName, pascalCaseName, modulePath);
    await this.generateRoutes(camelCaseName, pascalCaseName, modulePath);
    await this.generateValidation(camelCaseName, pascalCaseName, modulePath);
    
    if (this.config.generateTests) {
      await this.generateTests(camelCaseName, pascalCaseName);
    }
    
    if (this.config.generateDocs) {
      await this.generateDocs(camelCaseName, pascalCaseName, modulePath);
    }

    if (this.config.generateMigrations) {
      await this.generatePrismaModel(camelCaseName, pascalCaseName);
    }

    success(`Module generated at: ${modulePath}`);
  }

  async generateController(camelCaseName, pascalCaseName, modulePath) {
    const template = `import { BaseController } from "@core/base.controller";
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
`;

    fs.writeFileSync(path.join(modulePath, `${camelCaseName}.controller.ts`), template);
    log(`  📄 Controller: ${camelCaseName}.controller.ts`, colors.green);
  }

  async generateService(camelCaseName, pascalCaseName, modulePath) {
    const template = `import { BaseService } from "@core/base.service";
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
                // Add searchable fields here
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
`;

    fs.writeFileSync(path.join(modulePath, `${camelCaseName}.service.ts`), template);
    log(`  📄 Service: ${camelCaseName}.service.ts`, colors.green);
  }

  async generateRoutes(camelCaseName, pascalCaseName, modulePath) {
    const template = `import { Router } from "express";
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
`;

    fs.writeFileSync(path.join(modulePath, `${camelCaseName}.routes.ts`), template);
    log(`  📄 Routes: ${camelCaseName}.routes.ts`, colors.green);
  }

  async generateValidation(camelCaseName, pascalCaseName, modulePath) {
    const validationFields = this.config.fields
      .filter(field => !['id', 'createdAt', 'updatedAt', 'deletedAt'].includes(field.name))
      .map(field => {
        const required = field.required ? '' : '.optional()';
        const unique = field.unique ? '.unique()' : '';
        
        let validation = '';
        switch (field.type) {
          case 'String':
            validation = `z.string().min(1, "${field.name} is required")${required}${unique}`;
            break;
          case 'Int':
            validation = `z.number().int("${field.name} must be an integer")${required}`;
            break;
          case 'Float':
            validation = `z.number("${field.name} must be a number")${required}`;
            break;
          case 'Boolean':
            validation = `z.boolean("${field.name} must be a boolean")${required}`;
            break;
          case 'DateTime':
            validation = `z.date().or(z.string().datetime())${required}`;
            break;
          default:
            validation = `z.string()${required}`;
        }
        
        return `  ${field.name}: ${validation},`;
      })
      .join('\n');

    const template = `import { z } from "zod";

export const ${camelCaseName}IdSchema = z.object({
  id: z.string().uuid("Invalid ${camelCaseName} ID format"),
});

export const create${pascalCaseName}Schema = z.object({
${validationFields}
});

export const update${pascalCaseName}Schema = create${pascalCaseName}Schema.partial();

export type Create${pascalCaseName}Input = z.infer<typeof create${pascalCaseName}Schema>;
export type Update${pascalCaseName}Input = z.infer<typeof update${pascalCaseName}Schema>;
`;

    fs.writeFileSync(path.join(modulePath, `${camelCaseName}.validation.ts`), template);
    log(`  📄 Validation: ${camelCaseName}.validation.ts`, colors.green);
  }

  async generateTests(camelCaseName, pascalCaseName) {
    const testPath = path.join(__dirname, "../tests/unit", camelCaseName);
    fs.mkdirSync(testPath, { recursive: true });

    const template = `import { ${pascalCaseName}Service } from "@modules/${camelCaseName}/${camelCaseName}.service";
import { testUtils } from "../../tests/setup";

describe("${pascalCaseName}Service", () => {
  let ${camelCaseName}Service: ${pascalCaseName}Service;

  beforeEach(() => {
    ${camelCaseName}Service = new ${pascalCaseName}Service();
  });

  describe("create${pascalCaseName}", () => {
    it("should create a new ${camelCaseName}", async () => {
      const mock${pascalCaseName} = testUtils.mock${pascalCaseName}();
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

    fs.writeFileSync(path.join(testPath, `${camelCaseName}.service.test.ts`), template);
    log(`  📄 Tests: tests/unit/${camelCaseName}/${camelCaseName}.service.test.ts`, colors.green);
  }

  async generateDocs(camelCaseName, pascalCaseName, modulePath) {
    const template = `# ${pascalCaseName} Module

${this.config.description}

## API Endpoints

### Create ${pascalCaseName}
\`POST /api/v1/${camelCaseName}s\`

**Permissions Required:** \`${camelCaseName}:create\`

**Request Body:**
\`\`\`json
{
  // Add field examples here
}
\`\`\`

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

## Database Schema

\`\`\`prisma
model ${pascalCaseName} {
  id        String    @id @default(uuid())
${this.config.fields
  .filter(field => !['id', 'createdAt', 'updatedAt'].includes(field.name))
  .map(field => `  ${field.name}      ${field.type}${field.required ? '' : '?'}${field.unique ? ' @unique' : ''}`)
  .join('\n')}
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
${this.config.hasSoftDelete ? '  deletedAt DateTime?' : ''}
${this.config.hasAuditLogs ? '  auditLogs AuditLog[] @relation("UserAuditLogs")' : ''}

  @@map("${camelCaseName}s")
}
\`\`\`
`;

    fs.writeFileSync(path.join(modulePath, `README.md`), template);
    log(`  📄 Documentation: ${camelCaseName}/README.md`, colors.green);
  }

  async generatePrismaModel(camelCaseName, pascalCaseName) {
    const prismaPath = path.join(__dirname, "../prisma/schema.prisma");
    const prismaContent = fs.readFileSync(prismaPath, 'utf8');

    const modelDefinition = `model ${pascalCaseName} {
  id        String    @id @default(uuid())
${this.config.fields
  .filter(field => !['id', 'createdAt', 'updatedAt'].includes(field.name))
  .map(field => `  ${field.name}      ${field.type}${field.required ? '' : '?'}${field.unique ? ' @unique' : ''}`)
  .join('\n')}
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
${this.config.hasSoftDelete ? '  deletedAt DateTime?' : ''}
${this.config.hasAuditLogs ? '  auditLogs AuditLog[] @relation("UserAuditLogs")' : ''}

  @@map("${camelCaseName}s")
}

`;

    // Insert model before the last closing brace
    const lastBraceIndex = prismaContent.lastIndexOf('}');
    const newContent = prismaContent.slice(0, lastBraceIndex) + '\n' + modelDefinition + prismaContent.slice(lastBraceIndex);

    fs.writeFileSync(prismaPath, newContent);
    log(`  📄 Prisma Model: Added to schema.prisma`, colors.green);
  }

  async showNextSteps() {
    log("\n🎯 Next Steps", colors.bright + colors.blue);
    log("=".repeat(50), colors.blue);

    const steps = [
      "1. Run database migration:",
      `   npx prisma migrate dev --name add_${this.config.name}_module`,
      "",
      "2. Generate Prisma client:",
      "   npx prisma generate",
      "",
      "3. Add routes to src/routes/index.ts:",
      `   import { ${toPascalCase(this.config.name)}Routes } from "@modules/${toCamelCase(this.config.name)}/${toCamelCase(this.config.name)}.routes";`,
      `   const ${toCamelCase(this.config.name)}Routes = new ${toPascalCase(this.config.name)}Routes();`,
      `   app.use(\`\${API_PREFIX}/${toCamelCase(this.config.name)}s\`, ${toCamelCase(this.config.name)}Routes.getRouter());`,
      "",
      "4. Add permissions to prisma/seed.ts:",
      `   "${toCamelCase(this.config.name)}:create",`,
      `   "${toCamelCase(this.config.name)}:read",`,
      `   "${toCamelCase(this.config.name)}:update",`,
      `   "${toCamelCase(this.config.name)}:delete"`,
      "",
      "5. Run seed:",
      "   npm run prisma:seed",
      "",
      "6. Test your module:",
      "   npm run test",
      "",
      "7. Start the server:",
      "   npm run dev"
    ];

    steps.forEach(step => {
      if (step.startsWith("   ")) {
        log(step, colors.cyan);
      } else if (step.startsWith("")) {
        log(step, colors.reset);
      } else {
        log(step, colors.bright + colors.white);
      }
    });

    log("\n🚀 Your module is ready to use!", colors.bright + colors.green);
  }
}

// CLI argument handling
const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  log("Enhanced Module Generator", colors.bright + colors.cyan);
  log("Usage: npm run generate:module [module-name]", colors.white);
  log("\nOptions:", colors.bright + colors.white);
  log("  --help, -h     Show this help message", colors.white);
  log("  --version, -v  Show version", colors.white);
  log("\nExamples:", colors.bright + colors.white);
  log("  npm run generate:module product", colors.cyan);
  log("  npm run generate:module user-profile", colors.cyan);
  process.exit(0);
}

if (args.includes('--version') || args.includes('-v')) {
  log("Enhanced Module Generator v2.0.0", colors.cyan);
  process.exit(0);
}

// Start the generator
const generator = new ModuleGenerator();
generator.start().catch(err => {
  error(`Fatal error: ${err.message}`);
  process.exit(1);
}); 