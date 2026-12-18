/**
 * Publisher, support and legal details shown on the Account → About screens and
 * in the legal documents (Privacy Policy, Terms of Use, Legal Notice).
 *
 * App Store Review (5.1.1), Google Play's User Data policy, the GDPR (Art. 13)
 * and EU e-commerce law (Directive 2000/31/EC Art. 5, e.g. Slovenian ZEPT,
 * German DDG § 5) need the publisher's identity and a working contact to be
 * reachable from inside the app. Fill in every `TODO` before submitting, and use
 * the same details in App Store Connect and the Play Console.
 */

const TODO = 'TODO';

export const APP_INFO = {
  /** Name shown in the About section and legal texts. */
  appName: 'Redmine Client',

  /** The legal entity that publishes the app: the "trader". Source: deltok.si/o-nas. */
  developer: {
    name: 'Deltok Technologies d.o.o.',
    /** Postal address, one line per entry. */
    address: ['Regentova ulica 9', '2000 Maribor'],
    country: 'Slovenia',
    email: 'info@deltok.si',
    phone: '+386 40 907 604',
    /** Matična številka. */
    registrationNumber: '7603568000',
    /** Davčna številka. Optional; empty hides it. */
    taxNumber: '',
    /** VAT ID. Empty: the company is not VAT-registered (deltok.si/pogoji-poslovanja). */
    vatId: '',
    register: 'District Court of Maribor (Okrožno sodišče v Mariboru)',
    /**
     * Share capital (osnovni kapital), e.g. "EUR 7,500.00". ZGD-1 Art. 31 asks a
     * d.o.o. to state it alongside its register details.
     */
    shareCapital: TODO,
    website: 'https://deltok.si',
  },

  support: {
    email: 'info@deltok.si',
    /** Support page URL. App Store Connect requires one; empty hides the row in the app. */
    url: 'https://deltok.si/apps/redmine-client',
  },

  /**
   * Public copies of the legal documents for the store listings (App Store
   * Connect, Play Console), published by the deltok-portal repo under
   * /apps/redmine-client. The same texts ship inside the app (src/lib/legal.ts):
   * change both together.
   */
  privacyPolicyUrl: 'https://deltok.si/apps/redmine-client/privacy',
  termsUrl: 'https://deltok.si/apps/redmine-client/terms',

  /** Data-protection authority users can complain to (GDPR Art. 13(2)(d)). */
  supervisoryAuthority: {
    name: 'Informacijski pooblaščenec (Information Commissioner of the Republic of Slovenia)',
    url: 'https://www.ip-rs.si',
  },

  /** Law that governs the Terms of Use. */
  governingLaw: 'the Republic of Slovenia',

  /** Date the current legal texts take effect. Update when you change them. */
  legalEffectiveDate: '2026-12-18',
} as const;

const isTodo = (value: string) => value === TODO;

/** Drops unfilled values so screens never show a literal "TODO" in a release. */
export function filled(value: string | undefined): string | undefined {
  return value && !isTodo(value) ? value : undefined;
}

if (__DEV__) {
  const missing: string[] = [];
  const walk = (value: unknown, path: string) => {
    if (typeof value === 'string' && isTodo(value)) missing.push(path);
    else if (value && typeof value === 'object')
      for (const [key, child] of Object.entries(value)) walk(child, path ? `${path}.${key}` : key);
  };
  walk(APP_INFO, '');
  if (missing.length) {
    console.warn(
      `APP_INFO is missing publisher details required for store submission: ${missing.join(', ')}. Edit src/constants/app-info.ts.`,
    );
  }
}
