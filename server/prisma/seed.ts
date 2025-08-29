import { PostStatus, PrismaClient, Role, StorageProvider } from "@prisma/client"; // Import PostStatus
import { DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD, ROLE_PERMISSIONS } from "../src/config/constants";
import logger from "../src/config/winston";
import { hashPassword } from "../src/utils/password.util";

const prisma = new PrismaClient()

async function main() {
  logger.info("Starting database seeding...")

  // Create Permissions first
  logger.info("Creating permissions...")
  const allPermissions = new Set<string>()
  for (const permissions of Object.values(ROLE_PERMISSIONS)) {
    permissions.forEach(perm => allPermissions.add(perm))
  }

  const createdPermissions = new Map<string, string>()
  for (const permName of allPermissions) {
    const permission = await prisma.permission.upsert({
      where: { name: permName },
      update: {},
      create: { name: permName, description: `Permission for ${permName}` },
    })
    createdPermissions.set(permName, permission.id)
    logger.info(`Upserted permission: ${permission.name}`)
  }

  // Create default Admin user
  logger.info(`Creating default Admin user: ${DEFAULT_ADMIN_EMAIL}`)
  const hashedPassword = await hashPassword(DEFAULT_ADMIN_PASSWORD)
  const adminUser = await prisma.user.upsert({
    where: { email: DEFAULT_ADMIN_EMAIL },
    update: {
      password: hashedPassword,
      role: Role.ADMIN,
    },
    create: {
      email: DEFAULT_ADMIN_EMAIL,
      password: hashedPassword,
      name: "Admin User",
      role: Role.ADMIN,
    },
  })
  logger.info(`Upserted Admin user with ID: ${adminUser.id}`)

  // Assign all ADMIN role permissions to the admin user
  const adminPermissions = ROLE_PERMISSIONS.ADMIN
  if (adminPermissions && adminPermissions.length > 0) {
    await prisma.userPermission.deleteMany({
      where: { userId: adminUser.id },
    })
    await prisma.userPermission.createMany({
      data: adminPermissions.map((permName) => ({
        userId: adminUser.id,
        permissionId: createdPermissions.get(permName)!,
      })),
      skipDuplicates: true,
    })
    logger.info(`Assigned ${adminPermissions.length} permissions to Admin user.`)
  }

  // Create sample Categories
  logger.info("Creating sample categories...")
  const category1 = await prisma.category.upsert({
    where: { name: "Technology" },
    update: {},
    create: { name: "Technology", slug: "technology" },
  })
  const category2 = await prisma.category.upsert({
    where: { name: "Lifestyle" },
    update: {},
    create: { name: "Lifestyle", slug: "lifestyle" },
  })
  logger.info(`Upserted categories: ${category1.name}, ${category2.name}`)

  // Create Editor User
  const editorPassword = await hashPassword("editor123")
  const editorUser = await prisma.user.upsert({
    where: { email: "editor@example.com" },
    update: {
      password: editorPassword,
      role: Role.EDITOR,
      name: "Editor User",
      failedLoginAttempts: 0,
      lockUntil: null,
      deletedAt: null,
    },
    create: {
      email: "editor@example.com",
      password: editorPassword,
      name: "Editor User",
      role: Role.EDITOR,
    },
  })
  logger.info(`Upserted Editor User: ${editorUser.email}`)

  // Assign editor permissions
  const editorPermissions = ROLE_PERMISSIONS.EDITOR
  if (editorPermissions && editorPermissions.length > 0) {
    await prisma.userPermission.createMany({
      data: editorPermissions.map((permName) => ({
        userId: editorUser.id,
        permissionId: createdPermissions.get(permName)!,
      })),
      skipDuplicates: true,
    })
    logger.info(`Assigned ${editorPermissions.length} permissions to Editor User.`)
  }

  // Create Author User
  const authorPassword = await hashPassword("author123")
  const authorUser = await prisma.user.upsert({
    where: { email: "author@example.com" },
    update: {
      password: authorPassword,
      role: Role.AUTHOR,
      name: "Author User",
      failedLoginAttempts: 0,
      lockUntil: null,
      deletedAt: null,
    },
    create: {
      email: "author@example.com",
      password: authorPassword,
      name: "Author User",
      role: Role.AUTHOR,
    },
  })
  logger.info(`Upserted Author User: ${authorUser.email}`)

  // Assign author permissions
  const authorPermissions = ROLE_PERMISSIONS.AUTHOR
  if (authorPermissions && authorPermissions.length > 0) {
    await prisma.userPermission.createMany({
      data: authorPermissions.map((permName) => ({
        userId: authorUser.id,
        permissionId: createdPermissions.get(permName)!,
      })),
      skipDuplicates: true,
    })
    logger.info(`Assigned ${authorPermissions.length} permissions to Author User.`)
  }

  // Create Regular User (Reader)
  const userPassword = await hashPassword("user123")
  const regularUser = await prisma.user.upsert({
    where: { email: "user@example.com" },
    update: {
      password: userPassword,
      role: Role.USER,
      name: "Regular User",
      failedLoginAttempts: 0,
      lockUntil: null,
      deletedAt: null,
    },
    create: {
      email: "user@example.com",
      password: userPassword,
      name: "Regular User",
      role: Role.USER,
    },
  })
  logger.info(`Upserted Regular User: ${regularUser.email}`)

  // Assign basic user permissions to Regular User
  const basicUserPermissions = ROLE_PERMISSIONS.USER
  if (basicUserPermissions && basicUserPermissions.length > 0) {
    await prisma.userPermission.createMany({
      data: basicUserPermissions.map((permName) => ({
        userId: regularUser.id,
        permissionId: createdPermissions.get(permName)!,
      })),
      skipDuplicates: true,
    })
    logger.info(`Assigned ${basicUserPermissions.length} permissions to Regular User.`)
  }

  // Create some Tags, Series
  const tag1 = await prisma.tag.upsert({
    where: { slug: "ai" },
    update: {},
    create: { name: "AI", slug: "ai" },
  })
  const tag2 = await prisma.tag.upsert({
    where: { slug: "web-dev" },
    update: {},
    create: { name: "Web Development", slug: "web-dev" },
  })
  logger.info(`Upserted Tags: ${tag1.name}, ${tag2.name}`)

  const series1 = await prisma.series.upsert({
    where: { slug: "backend-series" },
    update: {},
    create: { name: "Backend Development Series", slug: "backend-series", description: "Deep dive into backend" },
  })
  logger.info(`Upserted Series: ${series1.name}`)

  // Create some posts
  const post1 = await prisma.post.upsert({
    where: { slug: "admins-first-post" }, // Use slug for upsert to avoid duplicates on re-seed
    update: {
      title: "Admin's First Post",
      slug: "admins-first-post",
      content: "This is a post created by the admin user.",
      authorId: adminUser.id,
      status: PostStatus.PUBLISHED,
      categoryId: category1.id,
      seriesId: series1.id,
      metaTitle: "Admin Post SEO Title",
      metaDescription: "This is the meta description for admin's first post.",
      canonicalUrl: "http://localhost:3000/posts/admins-first-post",
      deletedAt: null,
    },
    create: {
      title: "Admin's First Post",
      slug: "admins-first-post",
      content: "This is a post created by the admin user.",
      authorId: adminUser.id,
      status: PostStatus.PUBLISHED,
      categoryId: category1.id,
      seriesId: series1.id,
      metaTitle: "Admin Post SEO Title",
      metaDescription: "This is the meta description for admin's first post.",
      canonicalUrl: "http://localhost:3000/posts/admins-first-post",
    },
  })
  logger.info(`Upserted Post: ${post1.title}`)

  // Link tags to post1
  await prisma.postTag.upsert({
    where: { postId_tagId: { postId: post1.id, tagId: tag1.id } },
    update: {},
    create: { postId: post1.id, tagId: tag1.id },
  })
  await prisma.postTag.upsert({
    where: { postId_tagId: { postId: post1.id, tagId: tag2.id } },
    update: {},
    create: { postId: post1.id, tagId: tag2.id },
  })
  logger.info(`Linked tags to Post: ${post1.title}`)

  const post2 = await prisma.post.upsert({
    where: { slug: "users-first-post" },
    update: {
      title: "User's First Post",
      slug: "users-first-post",
      content: "This is a post created by the regular user.",
      authorId: regularUser.id,
      status: PostStatus.DRAFT, // This post is a draft
      categoryId: category2.id,
      deletedAt: null,
    },
    create: {
      title: "User's First Post",
      slug: "users-first-post",
      content: "This is a post created by the regular user.",
      authorId: regularUser.id,
      status: PostStatus.DRAFT,
      categoryId: category2.id,
    },
  })
  logger.info(`Upserted Post: ${post2.title}`)

  const post3 = await prisma.post.upsert({
    where: { slug: "scheduled-post-example" },
    update: {
      title: "Scheduled Post Example",
      slug: "scheduled-post-example",
      content: "This post is scheduled to be published in the future.",
      authorId: editorUser.id,
      status: PostStatus.SCHEDULED,
      publishedAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // Schedule for 24 hours from now
      categoryId: category1.id,
      deletedAt: null,
    },
    create: {
      title: "Scheduled Post Example",
      slug: "scheduled-post-example",
      content: "This post is scheduled to be published in the future.",
      authorId: editorUser.id,
      status: PostStatus.SCHEDULED,
      publishedAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // Schedule for 24 hours from now
      categoryId: category1.id,
    },
  })
  logger.info(`Upserted Post: ${post3.title}`)

  // Create a dummy file entry (for demonstration, actual file won't exist unless uploaded)
  const dummyFile = await prisma.file.upsert({
    where: { id: "dummy-file-1" },
    update: {
      filename: "dummy-image.png",
      mimeType: "image/png",
      size: 102400, // 100 KB
      url: "http://example.com/dummy-image.png",
      provider: StorageProvider.LOCAL, // Or S3, CLOUDINARY
      uploadedById: adminUser.id,
    },
    create: {
      id: "dummy-file-1",
      filename: "dummy-image.png",
      mimeType: "image/png",
      size: 102400, // 100 KB
      url: "http://example.com/dummy-image.png",
      provider: StorageProvider.LOCAL, // Or S3, CLOUDINARY
      uploadedById: adminUser.id,
    },
  })
  logger.info(`Upserted Dummy File: ${dummyFile.filename}`)

  // Create some comments
  const comment1 = await prisma.comment.upsert({
    where: { id: "comment-1" },
    update: {
      content: "Great post, Admin!",
      authorId: regularUser.id,
      postId: post1.id,
      deletedAt: null,
    },
    create: {
      id: "comment-1",
      content: "Great post, Admin!",
      authorId: regularUser.id,
      postId: post1.id,
    },
  })
  logger.info(`Upserted Comment: ${comment1.content}`)

  const reply1 = await prisma.comment.upsert({
    where: { id: "reply-1" },
    update: {
      content: "Thanks for the feedback!",
      authorId: adminUser.id,
      postId: post1.id,
      parentCommentId: comment1.id,
      deletedAt: null,
    },
    create: {
      id: "reply-1",
      content: "Thanks for the feedback!",
      authorId: adminUser.id,
      postId: post1.id,
      parentCommentId: comment1.id,
    },
  })
  logger.info(`Upserted Reply: ${reply1.content}`)

  logger.info("Database seeding completed.")
}

main()
  .catch((e) => {
    logger.error("Database seeding failed:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
