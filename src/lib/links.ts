import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback } from 'react';
import { Linking } from 'react-native';

import { useSession } from './auth';
import { useTabHref } from './navigation';

/** Scheme+host and path of an http(s) URL, without relying on a full URL implementation. */
const HTTP_URL = /^(https?:\/\/[^/?#]+)([^?#]*)/i;

/** "/issues/123", "/issues/123.json", "/issues/123/" → 123. */
const ISSUE_PATH = /^\/issues\/(\d+)(?:\.\w+)?\/?$/;

/**
 * The issue a URL points to, when it is an issue page on `baseUrl`'s server
 * (the same host, under the same path prefix). Accepts "#123" and "123" too, as
 * people paste those.
 */
export function issueIdFromLink(input: string, baseUrl: string): number | undefined {
  const text = input.trim();
  const bare = /^#?(\d+)$/.exec(text);
  if (bare) return Number(bare[1]);
  const url = HTTP_URL.exec(text);
  const base = HTTP_URL.exec(baseUrl);
  if (!url || !base) return undefined;
  // http and https count as the same server: people paste either.
  const host = (origin: string) => origin.replace(/^https?:\/\//i, '').toLowerCase();
  if (host(url[1]) !== host(base[1])) return undefined;
  const prefix = base[2].replace(/\/+$/, '');
  if (!url[2].startsWith(`${prefix}/`)) return undefined;
  const m = ISSUE_PATH.exec(url[2].slice(prefix.length));
  return m ? Number(m[1]) : undefined;
}

/** Makes server-relative ("/projects/x") and protocol-relative links absolute. */
export function absoluteUrl(href: string, baseUrl: string) {
  if (/^[a-z][\w+.-]*:/i.test(href)) return href;
  if (href.startsWith('//')) return `https:${href}`;
  const origin = HTTP_URL.exec(baseUrl)?.[1] ?? baseUrl;
  if (href.startsWith('/')) return `${origin}${href}`;
  return `${baseUrl}/${href}`;
}

/**
 * Opens a link from issue text: issues on the signed-in server open in the app,
 * in the current tab; mail links open the mail app; everything else opens in
 * the in-app browser.
 */
export function useOpenLink() {
  const { baseUrl } = useSession();
  const href = useTabHref();

  return useCallback(
    (link: string) => {
      const url = absoluteUrl(link, baseUrl);
      const issueId = /^https?:/i.test(url) ? issueIdFromLink(url, baseUrl) : undefined;
      if (issueId) {
        router.push(href.issue(issueId));
      } else if (/^https?:/i.test(url)) {
        void WebBrowser.openBrowserAsync(url);
      } else {
        Linking.openURL(url).catch(() => {});
      }
    },
    [baseUrl, href],
  );
}
