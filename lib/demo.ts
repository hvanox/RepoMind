import path from "node:path";
import { indexDemoRepo } from "./indexer";
import { demoPromise, getRepo, putRepo, setDemoPromise } from "./store";
import type { RepoIndex } from "./types";

export const DEMO_ID = "demo-aurora";

export async function ensureDemoRepo(): Promise<RepoIndex> {
  const cached = getRepo(DEMO_ID);
  if (cached) return cached;

  const pending = demoPromise();
  if (pending) return pending;

  const promise = (async () => {
    const root = process.env.REPOMIND_DEMO_DIR ?? path.join(process.cwd(), "demo-repos", "aurora");
    const repo = await indexDemoRepo(root);
    putRepo(repo);
    return repo;
  })();

  setDemoPromise(promise);
  try {
    return await promise;
  } catch (error) {
    setDemoPromise(Promise.reject(error));
    throw error;
  }
}
