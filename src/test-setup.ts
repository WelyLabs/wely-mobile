import { NgModule, provideZonelessChangeDetection } from '@angular/core';
import { getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { vi } from 'vitest';

// Global mocks
const MockIntersectionObserver = class {
  constructor(public callback: any) {}
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  root = null;
  rootMargin = '';
  thresholds = [];
  takeRecords = vi.fn();
};

const MockResizeObserver = class {
  constructor(public callback: any) {}
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
};

// Apply mocks IMMEDIATELY and globally
vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
vi.stubGlobal('ResizeObserver', MockResizeObserver);

(globalThis as any).IntersectionObserver = MockIntersectionObserver;
(globalThis as any).ResizeObserver = MockResizeObserver;
(window as any).IntersectionObserver = MockIntersectionObserver;
(window as any).ResizeObserver = MockResizeObserver;

/** Tests run without zone change detection, like the application. */
@NgModule({ providers: [provideZonelessChangeDetection()] })
class ZonelessTestingModule {}

// Initialize TestBed environment safely
try {
  getTestBed().initTestEnvironment([BrowserTestingModule, ZonelessTestingModule], platformBrowserTesting());
  console.log('🚀 [TestSetup] Test Environment initialized.');
} catch {
  // Environment might already be initialized by another worker or test run
  // console.log('⚠️ [TestSetup] Test Environment already initialized.');
}

// Ionic components query `window.matchMedia`, which jsdom does not implement.
if (!window.matchMedia) {
  window.matchMedia = (query: string): MediaQueryList =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }) as MediaQueryList;
}
