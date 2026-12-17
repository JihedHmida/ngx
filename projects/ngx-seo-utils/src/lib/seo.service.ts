import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Meta, MetaDefinition, Title } from '@angular/platform-browser';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { PageSeo, SeoSiteDefaults } from './seo.models';
import { SEO_SITE_DEFAULTS } from './seo.tokens';

const MANAGED_LINK_ATTRIBUTE = 'data-ngx-seo';
const STRUCTURED_DATA_SCRIPT_ID_PREFIX = 'ngx-seo-structured-data-';

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly siteDefaults: SeoSiteDefaults = inject(SEO_SITE_DEFAULTS);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly managedMetaSelectors = new Set<string>();

  constructor() {
    if (!this.siteDefaults.updateOnRouteChange) return;
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() => {
        const routeSeo = this.findDeepestRoute().snapshot.data['seo'] as PageSeo | undefined;
        this.applyPageSeo(routeSeo ?? {});
      });
  }

  /** Replaces every managed tag with the page values, falling back to the site defaults. */
  applyPageSeo(pageSeo: PageSeo = {}): void {
    const defaults = this.siteDefaults;
    const title = pageSeo.title ? `${pageSeo.title} ${defaults.titleSeparator} ${defaults.siteName}` : defaults.defaultTitle || defaults.siteName;
    const description = pageSeo.description ?? defaults.defaultDescription;
    const image = pageSeo.image ?? defaults.defaultImage;
    const canonicalUrl = this.resolveAbsoluteUrl(pageSeo.canonicalUrl ?? this.router.url.split(/[?#]/)[0]);

    this.clearManagedMeta();
    this.titleService.setTitle(title);

    this.setMeta({ name: 'description', content: description });
    this.setMeta({ name: 'keywords', content: [pageSeo.keywords ?? []].flat().join(', ') });
    this.setMeta({ name: 'robots', content: pageSeo.isHiddenFromSearchEngines ? 'noindex, nofollow' : 'index, follow' });

    this.setMeta({ property: 'og:title', content: title });
    this.setMeta({ property: 'og:description', content: description });
    this.setMeta({ property: 'og:url', content: canonicalUrl });
    this.setMeta({ property: 'og:site_name', content: defaults.siteName });
    this.setMeta({ property: 'og:locale', content: defaults.locale });
    this.setMeta({ property: 'og:type', content: pageSeo.openGraphType ?? defaults.openGraphType });

    this.setMeta({ name: 'twitter:card', content: pageSeo.twitterCardType ?? defaults.twitterCardType });
    this.setMeta({ name: 'twitter:title', content: title });
    this.setMeta({ name: 'twitter:description', content: description });
    this.setMeta({ name: 'twitter:site', content: defaults.twitterSiteHandle ?? '' });

    if (image) {
      const absoluteImageUrl = this.resolveAbsoluteUrl(image.url);
      this.setMeta({ property: 'og:image', content: absoluteImageUrl });
      this.setMeta({ property: 'og:image:width', content: image.width?.toString() ?? '' });
      this.setMeta({ property: 'og:image:height', content: image.height?.toString() ?? '' });
      this.setMeta({ property: 'og:image:type', content: image.mimeType ?? '' });
      this.setMeta({ property: 'og:image:alt', content: image.alternativeText ?? '' });
      this.setMeta({ name: 'twitter:image', content: absoluteImageUrl });
    }

    this.replaceManagedLinks(canonicalUrl, pageSeo.alternateLanguages ?? []);
    this.replaceStructuredData(pageSeo.structuredData);
  }

  private setMeta(definition: MetaDefinition): void {
    if (!definition.content) return;
    this.metaService.updateTag(definition);
    const attributeName = definition.name ? 'name' : 'property';
    this.managedMetaSelectors.add(`${attributeName}="${definition.name ?? definition.property}"`);
  }

  private clearManagedMeta(): void {
    this.managedMetaSelectors.forEach((selector) => this.metaService.removeTag(selector));
    this.managedMetaSelectors.clear();
  }

  private replaceManagedLinks(canonicalUrl: string, alternateLanguages: PageSeo['alternateLanguages'] & object): void {
    this.document.head.querySelectorAll(`link[${MANAGED_LINK_ATTRIBUTE}]`).forEach((link) => link.remove());
    this.appendManagedLink({ rel: 'canonical', href: canonicalUrl });
    for (const alternate of alternateLanguages) {
      this.appendManagedLink({ rel: 'alternate', href: this.resolveAbsoluteUrl(alternate.url), hreflang: alternate.languageCode });
    }
  }

  private appendManagedLink(attributes: Record<string, string>): void {
    const link = this.document.createElement('link');
    link.setAttribute(MANAGED_LINK_ATTRIBUTE, '');
    Object.entries(attributes).forEach(([name, value]) => link.setAttribute(name, value));
    this.document.head.appendChild(link);
  }

  private replaceStructuredData(structuredData: PageSeo['structuredData']): void {
    this.document.head.querySelectorAll(`script[id^="${STRUCTURED_DATA_SCRIPT_ID_PREFIX}"]`).forEach((script) => script.remove());
    [structuredData ?? []].flat().forEach((schemaObject, index) => {
      const script = this.document.createElement('script');
      script.id = `${STRUCTURED_DATA_SCRIPT_ID_PREFIX}${index}`;
      script.type = 'application/ld+json';
      // "<" is escaped so a value can never close the script element.
      script.textContent = JSON.stringify(schemaObject).replace(/</g, '\\u003c');
      this.document.head.appendChild(script);
    });
  }

  private resolveAbsoluteUrl(pathOrUrl: string): string {
    if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
    const siteUrl = this.siteDefaults.siteUrl.replace(/\/$/, '');
    return `${siteUrl}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
  }

  private findDeepestRoute(): ActivatedRoute {
    let route = this.activatedRoute;
    while (route.firstChild) route = route.firstChild;
    return route;
  }
}
