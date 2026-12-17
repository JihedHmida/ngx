import { CachedPage, PageCacheStore } from './server-cache.models';

/** Bounded by `maximumPages`; the oldest inserted page is evicted first. */
export class InMemoryPageCacheStore implements PageCacheStore {
  private readonly pagesByPath = new Map<string, CachedPage>();

  constructor(private readonly maximumPages = 500) {}

  get(path: string): CachedPage | undefined {
    return this.pagesByPath.get(path);
  }

  set(path: string, page: CachedPage): void {
    this.pagesByPath.delete(path);
    this.pagesByPath.set(path, page);
    if (this.pagesByPath.size > this.maximumPages) {
      const oldestPath = this.pagesByPath.keys().next().value as string;
      this.pagesByPath.delete(oldestPath);
    }
  }

  delete(path: string): void {
    this.pagesByPath.delete(path);
  }

  clear(): void {
    this.pagesByPath.clear();
  }

  listPaths(): string[] {
    return [...this.pagesByPath.keys()];
  }
}
