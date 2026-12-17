import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { RuntimeConfigurationSource } from './runtime-configuration.models';

type UrlOrFactory<Configuration> = string | ((configurationSoFar: Partial<Configuration>) => string);

/**
 * Loads json over http. Pass a function to build the url from the configuration loaded so far, for example
 * `(sofar) => sofar.apiUrl + '/web-init/' + sofar.siteKey`. Must be created inside an injection context.
 */
export function fromHttp<Configuration>(
  name: string,
  urlOrFactory: UrlOrFactory<Configuration>,
  options: { isRequired?: boolean; mapResponse?: (response: unknown) => Partial<Configuration> } = {},
): RuntimeConfigurationSource<Configuration> {
  const httpClient = inject(HttpClient);
  return {
    name,
    isRequired: options.isRequired,
    load: async (configurationSoFar) => {
      const url = typeof urlOrFactory === 'string' ? urlOrFactory : urlOrFactory(configurationSoFar);
      const response = await firstValueFrom(httpClient.get<unknown>(url));
      return options.mapResponse ? options.mapResponse(response) : (response as Partial<Configuration>);
    },
  };
}

/** A static value, useful for build-time defaults and tests. */
export function fromValue<Configuration>(name: string, value: Partial<Configuration>): RuntimeConfigurationSource<Configuration> {
  return { name, load: () => Promise.resolve(value) };
}
