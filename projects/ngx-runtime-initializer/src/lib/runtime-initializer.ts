import { EnvironmentProviders, Injector, TransferState, inject, runInInjectionContext, makeEnvironmentProviders, makeStateKey, provideAppInitializer } from '@angular/core';
import { firstValueFrom, from, timeout } from 'rxjs';
import { mergeConfiguration } from './merge-configuration';
import { RuntimeConfigurationOptions, RuntimeConfigurationSource } from './runtime-configuration.models';
import { RuntimeConfigurationStore } from './runtime-configuration.store';

const DEFAULT_TIMEOUT_MILLISECONDS = 5000;

/**
 * Loads the runtime configuration before the app renders and puts it in {@link RuntimeConfigurationStore}.
 * The factory `createOptions` and `onConfigurationReady` run in an injection context, so they can use `inject()`.
 * Other app initializers start at the same time as this one: services that need the configuration must be
 * started from `onConfigurationReady`, not from their own initializer.
 *
 * Failure handling: a failing optional source is reported and skipped; a failing required source, or a
 * failing validation, uses `fallbackConfiguration` when given and otherwise stops the application start.
 */
export function provideRuntimeConfiguration<Configuration>(
  createOptions: () => RuntimeConfigurationOptions<Configuration>,
): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideAppInitializer(async () => {
      const options = createOptions();
      const injector = inject(Injector);
      const store = inject(RuntimeConfigurationStore<Configuration>);
      const transferState = inject(TransferState);
      const timeoutMilliseconds = options.timeoutMilliseconds ?? DEFAULT_TIMEOUT_MILLISECONDS;

      try {
        let mergedConfiguration: Partial<Configuration> = {};
        for (const source of options.sources) {
          try {
            const sourceConfiguration = await loadSource(source, mergedConfiguration, transferState, timeoutMilliseconds);
            mergedConfiguration = mergeConfiguration(mergedConfiguration, sourceConfiguration);
          } catch (sourceError) {
            if (source.isRequired) throw sourceError;
            options.onFailure?.(sourceError);
          }
        }
        const finalConfiguration = options.validate ? options.validate(mergedConfiguration) : (mergedConfiguration as Configuration);
        store.set(finalConfiguration);
        await runInInjectionContext(injector, () => options.onConfigurationReady?.(finalConfiguration));
      } catch (error) {
        options.onFailure?.(error);
        if (!options.fallbackConfiguration) throw error;
        store.set(options.fallbackConfiguration);
        await runInInjectionContext(injector, () => options.onConfigurationReady?.(options.fallbackConfiguration!));
      }
    }),
  ]);
}

async function loadSource<Configuration>(
  source: RuntimeConfigurationSource<Configuration>,
  configurationSoFar: Partial<Configuration>,
  transferState: TransferState,
  timeoutMilliseconds: number,
): Promise<Partial<Configuration>> {
  const stateKey = makeStateKey<Partial<Configuration>>(`ngx-runtime-configuration:${source.name}`);
  const alreadyLoadedByServer = transferState.get(stateKey, null);
  if (alreadyLoadedByServer) {
    transferState.remove(stateKey);
    return alreadyLoadedByServer;
  }
  const loaded = await firstValueFrom(from(source.load(configurationSoFar)).pipe(timeout(timeoutMilliseconds)));
  transferState.set(stateKey, loaded);
  return loaded;
}
