import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { DataLayerEntry, PageAttribution } from './analytics.models';
import { ANALYTICS_CONFIGURATION } from './analytics.tokens';
import { DataLayerService } from './data-layer.service';

interface TrackedSection {
  name: string;
  isIntersecting: boolean;
  visibleSinceTimestamp: number | null;
  totalVisibleMilliseconds: number;
  hasBeenViewed: boolean;
}

interface LastInternalLinkClick {
  linkText: string;
  linkUrl: string;
  sectionName: string;
  pagePath: string;
  clickedAtTimestamp: number;
}

export function createSlug(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

/**
 * Pushes visitor behaviour to the dataLayer (GA4 reads it through GTM):
 * `spa_page_view`, `link_click`, `button_click`, `section_view`, `section_engagement` and `scroll_depth`.
 * Every feature can be switched off in the configuration. Browser only.
 */
@Injectable({ providedIn: 'root' })
export class BehaviorTrackerService {
  private readonly configuration = inject(ANALYTICS_CONFIGURATION).behavior;
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly dataLayer = inject(DataLayerService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly trackedSectionsByElement = new Map<Element, TrackedSection>();
  private elementsAlreadyScanned = new WeakSet<Element>();
  private sectionObserver?: IntersectionObserver;
  private documentMutationObserver?: MutationObserver;
  private sectionScanTimer?: ReturnType<typeof setTimeout>;
  private lastInternalLinkClick?: LastInternalLinkClick;
  private lastTrackedPagePath = '';
  private readonly sentScrollDepthSteps = new Set<number>();
  private currentAttribution: PageAttribution = {};
  private hasStarted = false;

  start(): void {
    if (!this.isBrowser || this.hasStarted) return;
    this.hasStarted = true;

    this.router.events.subscribe((routerEvent) => {
      if (routerEvent instanceof NavigationStart) this.flushSectionEngagement({ shouldForgetSections: true });
      if (routerEvent instanceof NavigationEnd) this.handleNavigationEnd();
    });
    if (this.configuration.isClickTrackingEnabled) {
      this.document.addEventListener('click', (clickEvent) => this.handleClick(clickEvent), { capture: true });
    }
    if (this.configuration.isScrollDepthTrackingEnabled) {
      window.addEventListener('scroll', () => this.handleScroll(), { passive: true });
    }
    window.addEventListener('pagehide', () => this.flushSectionEngagement({ shouldForgetSections: true }));
    this.document.addEventListener('visibilitychange', () => this.handleVisibilityChange());
  }

  /** Pushes a custom event enriched with the current page path. */
  trackEvent(eventName: string, parameters: DataLayerEntry = {}): void {
    if (!this.dataLayer.isEnabled) return;
    this.dataLayer.push({ event: eventName, page_path: this.currentPagePath(), ...parameters });
  }

  /** Attribution of the current page, to attach to conversions such as form submissions. */
  getCurrentAttribution(): PageAttribution {
    return this.currentAttribution;
  }

  private currentPagePath(): string {
    return this.router.url.split(/[?#]/)[0] || '/';
  }

  private handleNavigationEnd(): void {
    const pagePath = this.currentPagePath();
    this.sentScrollDepthSteps.clear();

    if (pagePath !== this.lastTrackedPagePath) {
      this.currentAttribution = this.resolveAttribution(pagePath);
      if (this.configuration.isPageViewTrackingEnabled) {
        // The page sets its own <title> during this tick, so the event is sent after it.
        setTimeout(() => {
          const { fromLinkText, fromSection, fromPage } = this.currentAttribution;
          this.trackEvent('spa_page_view', {
            page_title: this.document.title,
            page_location: location.href,
            from_link_text: fromLinkText,
            from_section: fromSection,
            from_page: fromPage,
          });
        }, 0);
      }
      this.lastTrackedPagePath = pagePath;
    }
    if (this.configuration.isSectionTrackingEnabled) {
      this.elementsAlreadyScanned = new WeakSet<Element>();
      this.scheduleSectionScan();
      this.observeDocumentChanges();
    }
  }

  private resolveAttribution(pagePath: string): PageAttribution {
    const click = this.lastInternalLinkClick;
    this.lastInternalLinkClick = undefined;
    if (!click || Date.now() - click.clickedAtTimestamp > this.configuration.linkAttributionWindowMilliseconds) return {};
    try {
      if (new URL(click.linkUrl, location.origin).pathname !== pagePath) return {};
    } catch {
      return {};
    }
    return { fromLinkText: click.linkText, fromSection: click.sectionName, fromPage: click.pagePath };
  }

  private handleClick(clickEvent: Event): void {
    const clickedElement = (clickEvent.target as Element | null)?.closest?.('a[href], button');
    if (!clickedElement) return;

    const visibleText = (clickedElement.getAttribute('aria-label') || clickedElement.textContent || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80);
    const sectionName = this.findSectionNameOf(clickedElement);
    const href = clickedElement.getAttribute('href') ?? '';

    if (clickedElement.tagName === 'A') {
      const linkType = this.classifyLink(href);
      this.trackEvent('link_click', { link_text: visibleText, link_url: href, link_type: linkType, section: sectionName });
      if (linkType === 'internal') {
        this.lastInternalLinkClick = {
          linkText: visibleText,
          linkUrl: href,
          sectionName,
          pagePath: this.currentPagePath(),
          clickedAtTimestamp: Date.now(),
        };
      }
    } else if (visibleText) {
      this.trackEvent('button_click', { button_text: visibleText, section: sectionName });
    }
  }

  private classifyLink(href: string): 'phone' | 'email' | 'whatsapp' | 'external' | 'internal' {
    if (href.startsWith('tel:')) return 'phone';
    if (href.startsWith('mailto:')) return 'email';
    if (href.includes('wa.me')) return 'whatsapp';
    if (/^https?:\/\//.test(href) && !href.startsWith(location.origin)) return 'external';
    return 'internal';
  }

  private findSectionNameOf(element: Element): string {
    const container = element.closest('section, header, footer, dialog');
    if (!container) return 'page';
    return ['HEADER', 'FOOTER', 'DIALOG'].includes(container.tagName)
      ? container.tagName.toLowerCase()
      : this.readSectionName(container);
  }

  private readSectionName(sectionElement: Element): string {
    return (
      sectionElement.id ||
      sectionElement.getAttribute('data-section') ||
      createSlug(sectionElement.querySelector('h1, h2, h3')?.textContent ?? '') ||
      'section'
    );
  }

  private observeDocumentChanges(): void {
    if (this.documentMutationObserver) return;
    // Pages render asynchronously (lazy routes, API data), so sections are picked up as they appear.
    this.documentMutationObserver = new MutationObserver(() => this.scheduleSectionScan());
    this.documentMutationObserver.observe(this.document.body, { childList: true, subtree: true });
  }

  private scheduleSectionScan(): void {
    clearTimeout(this.sectionScanTimer);
    this.sectionScanTimer = setTimeout(() => this.scanSections(), 250);
  }

  private scanSections(): void {
    if (typeof IntersectionObserver === 'undefined') return;
    this.sectionObserver ??= new IntersectionObserver(
      (entries) => entries.forEach((entry) => this.handleIntersection(entry)),
      { threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    this.document.querySelectorAll(this.configuration.sectionSelector).forEach((sectionElement) => {
      if (this.elementsAlreadyScanned.has(sectionElement)) return;
      this.elementsAlreadyScanned.add(sectionElement);
      this.trackedSectionsByElement.set(sectionElement, {
        name: this.readSectionName(sectionElement),
        isIntersecting: false,
        visibleSinceTimestamp: null,
        totalVisibleMilliseconds: 0,
        hasBeenViewed: false,
      });
      this.sectionObserver?.observe(sectionElement);
    });
  }

  private handleIntersection(entry: IntersectionObserverEntry): void {
    const section = this.trackedSectionsByElement.get(entry.target);
    if (!section) return;
    section.isIntersecting =
      entry.isIntersecting && (entry.intersectionRatio >= 0.5 || entry.intersectionRect.height >= innerHeight * 0.5);
    if (section.isIntersecting) this.markSectionVisible(section);
    else this.markSectionHidden(section);
  }

  private markSectionVisible(section: TrackedSection): void {
    if (section.visibleSinceTimestamp !== null || this.document.hidden) return;
    section.visibleSinceTimestamp = Date.now();
    setTimeout(() => {
      if (section.visibleSinceTimestamp !== null && !section.hasBeenViewed) {
        section.hasBeenViewed = true;
        this.trackEvent('section_view', { section_name: section.name });
      }
    }, this.configuration.minimumSectionViewMilliseconds);
  }

  private markSectionHidden(section: TrackedSection): void {
    if (section.visibleSinceTimestamp === null) return;
    section.totalVisibleMilliseconds += Date.now() - section.visibleSinceTimestamp;
    section.visibleSinceTimestamp = null;
  }

  private handleVisibilityChange(): void {
    if (this.document.hidden) {
      this.trackedSectionsByElement.forEach((section) => this.markSectionHidden(section));
      this.flushSectionEngagement({ shouldForgetSections: false });
    } else {
      this.trackedSectionsByElement.forEach((section) => section.isIntersecting && this.markSectionVisible(section));
    }
  }

  private flushSectionEngagement(options: { shouldForgetSections: boolean }): void {
    this.trackedSectionsByElement.forEach((section) => {
      this.markSectionHidden(section);
      const engagedSeconds = Math.round(section.totalVisibleMilliseconds / 1000);
      if (engagedSeconds >= this.configuration.minimumSectionEngagementSeconds) {
        this.trackEvent('section_engagement', { section_name: section.name, seconds: engagedSeconds });
      }
      section.totalVisibleMilliseconds = 0;
    });
    if (options.shouldForgetSections) {
      this.sectionObserver?.disconnect();
      this.trackedSectionsByElement.clear();
    }
  }

  private handleScroll(): void {
    const documentHeight = this.document.documentElement.scrollHeight;
    if (!documentHeight) return;
    const scrolledPercent = ((window.scrollY + innerHeight) / documentHeight) * 100;
    for (const step of this.configuration.scrollDepthPercentSteps) {
      if (scrolledPercent >= step - 1 && !this.sentScrollDepthSteps.has(step)) {
        this.sentScrollDepthSteps.add(step);
        this.trackEvent('scroll_depth', { percent: step });
      }
    }
  }
}
