import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SeoService } from './seo.service';
import { provideSeo } from './provide-seo';

describe('SeoService', () => {
  let seoService: SeoService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSeo({ siteName: 'Acme', siteUrl: 'https://acme.test', defaultDescription: 'Default', updateOnRouteChange: false }),
      ],
    });
    seoService = TestBed.inject(SeoService);
  });

  it('builds the title from page title and site name', () => {
    seoService.applyPageSeo({ title: 'About' });
    expect(document.title).toBe('About | Acme');
  });

  it('writes a canonical link resolved against the site url', () => {
    seoService.applyPageSeo({ canonicalUrl: '/about' });
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://acme.test/about');
  });

  it('marks hidden pages noindex and escapes structured data', () => {
    seoService.applyPageSeo({ isHiddenFromSearchEngines: true, structuredData: { name: '</script>' } });
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
    expect(document.head.querySelector('script[type="application/ld+json"]')?.textContent).not.toContain('</script>');
  });

  it('removes stale tags when applied again', () => {
    seoService.applyPageSeo({ keywords: ['a', 'b'] });
    seoService.applyPageSeo({});
    expect(document.head.querySelector('meta[name="keywords"]')).toBeNull();
  });
});
