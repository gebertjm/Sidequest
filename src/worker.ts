import { imageHandler } from "./server/images";
import { ApiError, errorResponse, type Env } from "./server/types";

type WorkerEnv = Env & { ASSETS: Fetcher };
const handleImage = imageHandler();

// Workers Builds does not discover Pages Functions. Route the same API handler
// explicitly and let Workers Static Assets serve the existing offline app.
export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const pathname = new URL(request.url).pathname;
    if (pathname === "/api/images" || pathname === "/api/images/")
      return handleImage(request, env);
    const recovery = pathname.match(/^\/api\/images\/([^/]+)\/?$/);
    if (recovery) {
      try {
        return handleImage(request, env, decodeURIComponent(recovery[1]));
      } catch {
        return errorResponse(
          new ApiError("invalid_request", "Invalid request ID."),
        );
      }
    }
    if (pathname === "/api" || pathname.startsWith("/api/"))
      return errorResponse(
        new ApiError("not_found", "This API route does not exist.", 404),
      );
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<WorkerEnv>;
