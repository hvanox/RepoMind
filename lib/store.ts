import type { RepoIndex, RepoSummary } from "./types";

type Store = Map<string, RepoIndex>;

const globalStore = globalThis as typeof globalThis & {
  __repomindStore?: Store;
  __repomindDemo?: Promise<RepoIndex>;
};

function store(): Store {
  if (!globalStore.__repomindStore) {
    globalStore.__repomindStore = new Map();
  }
  return globalStore.__repomindStore;
}

export function getRepo(id: string): RepoIndex | undefined {
  return store().get(id);
}

export function putRepo(repo: RepoIndex): RepoIndex {
  const map = store();
  map.set(repo.summary.id, repo);

  if (map.size > 12) {
    const oldest = [...map.values()].sort((left, right) =>
      left.summary.indexedAt.localeCompare(right.summary.indexedAt)
    )[0];
    if (oldest) map.delete(oldest.summary.id);
  }

  return repo;
}

export function listRepos(): RepoSummary[] {
  return [...store().values()]
    .map((repo) => repo.summary)
    .sort((left, right) => right.indexedAt.localeCompare(left.indexedAt));
}

export function demoPromise(): Promise<RepoIndex> | undefined {
  return globalStore.__repomindDemo;
}

export function setDemoPromise(promise: Promise<RepoIndex>): void {
  globalStore.__repomindDemo = promise;
}
