import { Router } from "express"

// Import all routes
import { AuthRoutes } from "@modules/auth/auth.routes"
import { BookmarkRoutes } from "@modules/bookmark/bookmark.routes"
import { CategoryRoutes } from "@modules/category/category.routes"
import { CommentRoutes } from "@modules/comment/comment.routes"
import { ContactRoutes } from "@modules/contact/contact.routes"
import { FileRoutes } from "@modules/file/file.routes"
import { LikeRoutes } from "@modules/like/like.routes"
import { NewsletterRoutes } from "@modules/newsletter/newsletter.routes"
import { PostRoutes } from "@modules/post/post.routes"
import { SeriesRoutes } from "@modules/series/series.routes"
import { TagRoutes } from "@modules/tag/tag.routes"
import { UserRoutes } from "@modules/user/user.routes"
import ResumeRoutes from "@modules/resume/index"
import { HealthRoutes } from "@routes/health.routes"
import { SystemRoutes } from "@routes/system.routes"

export class MainRouter {
  public router: Router
  private readonly apiPrefix = "/api/v1"

  constructor() {
    this.router = Router()
    this.initializeRoutes()
  }

  private initializeRoutes() {
    // Non-API routes
    this.router.use("/health", new HealthRoutes().router)

    // API routes configuration
    const routes: { path: string; handler: Router }[] = [
      { path: "/auth", handler: new AuthRoutes().router },
      { path: "/users", handler: new UserRoutes().router },
      { path: "/posts", handler: new PostRoutes().router },
      { path: "/categories", handler: new CategoryRoutes().router },
      { path: "/tags", handler: new TagRoutes().router },
      { path: "/series", handler: new SeriesRoutes().router },
      { path: "/comments", handler: new CommentRoutes().router },
      { path: "/likes", handler: new LikeRoutes().router },
      { path: "/bookmarks", handler: new BookmarkRoutes().router },
      { path: "/files", handler: new FileRoutes().router },
      { path: "/newsletter", handler: new NewsletterRoutes().router },
      { path: "/contacts", handler: new ContactRoutes().router },
      { path: "/resumes", handler: ResumeRoutes },
      { path: "/system", handler: new SystemRoutes().router },
    ]

    // Dynamically mount all API routes
    routes.forEach(({ path, handler }) => {
      this.router.use(`${this.apiPrefix}${path}`, handler)
    })
  }
}