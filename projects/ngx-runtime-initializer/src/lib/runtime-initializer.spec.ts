import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { fromValue } from './configuration-sources';
import { mergeConfiguration } from './merge-configuration';
import { provideRuntimeConfiguration } from './runtime-initializer';
import { RuntimeConfigurationStore } from './runtime-configuration.store';

interface SiteConfiguration {
  apiUrl: string;
  siteKey: string;
  features?: { blog: boolean; shop: boolean };
}

async function initialize(options: Parameters<typeof provideRuntimeConfiguration<SiteConfiguration>>[0]) {
  TestBed.configureTestingModule({ providers: [provideRuntimeConfiguration(options)] });
  await TestBed.inject(ApplicationInitStatus).donePromise;
  return TestBed.inject(RuntimeConfigurationStore<SiteConfiguration>);
}

describe('provideRuntimeConfiguration', () => {
  it('merges sources in order and passes earlier results to later ones', async () => {
    const store = await initialize(() => ({
      sources: [
        fromValue<SiteConfiguration>('defaults', { apiUrl: '/api', features: { blog: true, shop: false } }),
        { name: 'site', load: async (soFar) => ({ siteKey: `site-for-${soFar.apiUrl}`, features: { blog: true, shop: true } }) },
      ],
    }));
    expect(store.require()).toEqual({ apiUrl: '/api', siteKey: 'site-for-/api', features: { blog: true, shop: true } });
  });

  it('skips a failing optional source but stops on a failing required one', async () => {
    const failingSource = { name: 'broken', load: () => Promise.reject(new Error('down')) };
    const store = await initialize(() => ({
      sources: [fromValue<SiteConfiguration>('base', { apiUrl: '/api', siteKey: 'a' }), failingSource],
    }));
    expect(store.require().siteKey).toBe('a');

    TestBed.resetTestingModule();
    await expect(initialize(() => ({ sources: [{ ...failingSource, isRequired: true }] }))).rejects.toThrow('down');
  });

  it('uses the fallback when validation fails', async () => {
    const fallbackConfiguration = { apiUrl: '/fallback', siteKey: 'fallback' };
    const store = await initialize(() => ({
      sources: [fromValue<SiteConfiguration>('base', {})],
      validate: (merged) => {
        if (!merged.apiUrl) throw new Error('apiUrl is required');
        return merged as SiteConfiguration;
      },
      fallbackConfiguration,
    }));
    expect(store.require()).toEqual(fallbackConfiguration);
  });
});

describe('mergeConfiguration', () => {
  it('merges nested objects and replaces arrays', () => {
    expect(mergeConfiguration({ nested: { a: 1, b: 2 }, list: [1] } as never, { nested: { b: 3 }, list: [2] } as never)).toEqual({
      nested: { a: 1, b: 3 },
      list: [2],
    });
  });
});
