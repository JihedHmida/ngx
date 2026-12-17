import { Observable } from 'rxjs';

/**
 * One place a configuration can come from (a json file, the web-init endpoint, an environment variable...).
 * It receives what the previous sources produced, so a later source can build its url from an earlier one.
 */
export interface RuntimeConfigurationSource<Configuration> {
  /** Unique name; also the TransferState key, so the browser reuses what the server already loaded. */
  name: string;
  load(configurationSoFar: Partial<Configuration>): Observable<Partial<Configuration>> | Promise<Partial<Configuration>>;
  /** When true a failing source stops the application start. Default: the failure is reported and skipped. */
  isRequired?: boolean;
}

export interface RuntimeConfigurationOptions<Configuration> {
  /** Loaded in order; later sources win over earlier ones (objects are merged deeply, arrays replaced). */
  sources: RuntimeConfigurationSource<Configuration>[];
  /** Turns the merged value into the final configuration, or throws. Run once after all sources. */
  validate?: (mergedConfiguration: Partial<Configuration>) => Configuration;
  /** Used when loading or validation fails and the failure is not fatal. */
  fallbackConfiguration?: Configuration;
  timeoutMilliseconds?: number;
  /** Runs once the configuration is final, before the app renders, in an injection context. */
  onConfigurationReady?: (configuration: Configuration) => void | Promise<void>;
  onFailure?: (error: unknown) => void;
}
