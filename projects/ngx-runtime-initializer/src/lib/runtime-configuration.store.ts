import { Injectable, Signal, computed, signal } from '@angular/core';

/** Holds the loaded configuration. Read it with `store.require()` or the `configuration` signal. */
@Injectable({ providedIn: 'root' })
export class RuntimeConfigurationStore<Configuration = Record<string, unknown>> {
  private readonly configurationSignal = signal<Configuration | undefined>(undefined);

  readonly configuration: Signal<Configuration | undefined> = this.configurationSignal.asReadonly();
  readonly isReady = computed(() => this.configurationSignal() !== undefined);

  set(configuration: Configuration): void {
    this.configurationSignal.set(configuration);
  }

  /** Throws when read before the initializer finished, which would be a wiring mistake. */
  require(): Configuration {
    const configuration = this.configurationSignal();
    if (configuration === undefined) throw new Error('[RuntimeConfigurationStore] configuration read before it was loaded');
    return configuration;
  }
}
