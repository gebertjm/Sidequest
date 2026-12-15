import { imageHandler } from "../../../src/server/images";
import type { Env } from "../../../src/server/types";
const handle = imageHandler();
export const onRequest: PagesFunction<Env> = (context) =>
  handle(context.request, context.env, String(context.params.id));
