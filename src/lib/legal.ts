/**
 * In-app legal documents. They are templates written for this app's actual
 * behaviour (no developer backend, no analytics, data stays between the device
 * and the user's own Redmine server). Have them reviewed by a lawyer for your
 * jurisdiction before release, and keep them in sync with the store listings
 * (App Store privacy "nutrition label", Google Play Data safety form).
 */
import { APP_INFO, filled } from '@/constants/app-info';

export type LegalBlock = string | { bullets: string[] };
export type LegalSection = { heading: string; body: LegalBlock[] };
export type LegalDocument = { title: string; effectiveDate: string; sections: LegalSection[] };

const { appName, developer } = APP_INFO;
const contactEmail = filled(developer.email) ?? filled(APP_INFO.support.email);
const contactLine = contactEmail
  ? `email ${contactEmail}`
  : 'the contact details in the Legal Notice';

function publisherLines(): string[] {
  return [
    developer.name,
    ...developer.address.map(filled),
    filled(developer.country),
    contactEmail ? `Email: ${contactEmail}` : undefined,
    filled(developer.phone) ? `Phone: ${developer.phone}` : undefined,
  ].filter((line): line is string => !!line);
}

export function privacyPolicy(): LegalDocument {
  const authority = filled(APP_INFO.supervisoryAuthority.name);
  return {
    title: 'Privacy Policy',
    effectiveDate: APP_INFO.legalEffectiveDate,
    sections: [
      {
        heading: 'Summary',
        body: [
          `${appName} is a client for Redmine servers. It connects only to the Redmine server you sign in to. We do not run any servers for the app, and we do not collect, receive, sell or share your personal data. The app contains no advertising, analytics, tracking or crash-reporting services.`,
        ],
      },
      {
        heading: 'Who is responsible',
        body: [
          `The publisher of the app is:`,
          { bullets: publisherLines() },
          `The organisation that operates your Redmine server is responsible for the data stored on that server and decides how it is processed. Its own privacy policy applies to that data. We are the controller only for messages you send us, such as support requests.`,
        ],
      },
      {
        heading: 'Data stored on your device',
        body: [
          'To keep you signed in, remember a running timer and check for issue updates, the app stores the following on your device only, in the system’s encrypted storage (iOS Keychain, Android Keystore), for each account you sign in to:',
          {
            bullets: [
              "The Redmine server's address and your API access key.",
              'Your Redmine user ID, login and name, to list your accounts and let you switch between them.',
              'A running timer, if you start one: the issue number, issue subject and start time.',
              'If you turn on issue notifications: your Redmine user ID and the time of the newest change already notified.',
            ],
          },
          'If you sign in with a username and password, the password is sent once to your Redmine server to obtain your API key. It is never stored.',
          'Signing out of an account deletes its data from the device. Uninstalling the app deletes everything.',
        ],
      },
      {
        heading: 'Data exchanged with your Redmine server',
        body: [
          "The app sends requests directly from your device to your Redmine server through its REST API, authenticated with your API key. It downloads and shows data you have access to there, such as your user profile (name, login, email), projects, issues, comments and time entries. What you create or change in the app (issues, comments, time entries and any files you choose to attach) is sent only to that server.",
          'If you turn on issue notifications, the app also contacts your server in the background from time to time, as your device allows, to look for changed issues. It shows notifications it creates on your device; no notification content passes through us or through Apple or Google push services. Turning notifications off or signing out stops these checks.',
          'Apart from what is listed above, downloaded data is kept in memory while the app runs and is not written to storage. We recommend using a server address that starts with https:// so this traffic is encrypted. The app also connects to plain http:// addresses if you enter one.',
        ],
      },
      {
        heading: 'App stores and operating systems',
        body: [
          'Apple (App Store) and Google (Google Play) process data when you download and update the app, under their own privacy policies. If you allow your device to share diagnostics with app developers, Apple or Google may give us anonymous crash reports and usage statistics. We use these only to fix problems.',
        ],
      },
      {
        heading: 'Support requests',
        body: [
          'If you email us, we receive your email address, your message and anything you include. "Contact Support" in the app fills in the app version, operating system version and device model to help us diagnose problems; you can delete them before sending. We use this only to answer you (legal basis: GDPR Art. 6(1)(b) and (f)) and delete it when it is no longer needed, at the latest 24 months after the conversation ends.',
        ],
      },
      {
        heading: 'Permissions',
        body: [
          'The app asks for a permission only when you use a feature that needs it, and you can revoke it in your device settings at any time:',
          {
            bullets: [
              'Camera: to take a photo when you choose to attach one to an issue.',
              'Photo library: to pick photos or videos when you choose to attach them to an issue. Only the items you select are read.',
              'Notifications: to tell you about issue changes, if you turn on issue notifications.',
            ],
          },
          'Photos and files you attach are uploaded only to your Redmine server. The app does not access your location, contacts or advertising identifier.',
        ],
      },
      {
        heading: 'Your rights',
        body: [
          'Under the GDPR and similar laws you have the right to access, correct and delete your personal data, to restrict or object to its processing, and to data portability. As we hold no data about you other than support emails, requests about Redmine data should go to your Redmine server administrator. For anything we hold, contact us using the details above.',
          authority
            ? `You also have the right to lodge a complaint with a data protection supervisory authority, in particular in your country of residence or with ${authority}${APP_INFO.supervisoryAuthority.url ? ` (${APP_INFO.supervisoryAuthority.url})` : ''}.`
            : 'You also have the right to lodge a complaint with a data protection supervisory authority, in particular in your country of residence.',
        ],
      },
      {
        heading: 'Children',
        body: [
          `${appName} is a business tool and is not directed at children under 16. We do not knowingly process children's data.`,
        ],
      },
      {
        heading: 'Changes',
        body: [
          'If we change how the app handles data, we will update this policy and its effective date, and describe significant changes in the app’s release notes.',
          ...(filled(APP_INFO.privacyPolicyUrl)
            ? [`The current version is also published at ${APP_INFO.privacyPolicyUrl}`]
            : []),
        ],
      },
      {
        heading: 'Contact',
        body: [`For privacy questions, ${contactLine}.`],
      },
    ],
  };
}

export function termsOfUse(): LegalDocument {
  const law = filled(APP_INFO.governingLaw);
  return {
    title: 'Terms of Use',
    effectiveDate: APP_INFO.legalEffectiveDate,
    sections: [
      {
        heading: 'Agreement',
        body: [
          `These terms are an agreement between you and ${developer.name} ("we") for your use of ${appName} (the "app"). By installing or using the app you accept them. If you do not accept them, do not use the app.`,
        ],
      },
      {
        heading: 'Licence',
        body: [
          'We grant you a personal, non-exclusive, non-transferable, revocable licence to use the app on devices you own or control, in line with these terms and the usage rules of the store you downloaded it from. You may not copy, modify, resell or reverse-engineer the app except where the law expressly allows it.',
        ],
      },
      {
        heading: 'Your Redmine server and account',
        body: [
          'The app works only with a Redmine server you have access to. Your account, its data and the rules for using it are provided by the server operator, not by us. You are responsible for keeping your credentials safe, for using only accounts you are authorised to use, and for everything done in the app with your account.',
        ],
      },
      {
        heading: 'Acceptable use',
        body: [
          'Do not use the app to break the law, to access systems or data without permission, or to interfere with a Redmine server or other users.',
        ],
      },
      {
        heading: 'Trademarks and open source',
        body: [
          `Redmine is a trademark of its respective owner. ${appName} is an independent app and is not affiliated with, endorsed by or sponsored by the Redmine project. The app includes open-source software, listed with its licences under Account → Open-Source Licenses. Those licences take precedence for the components they cover.`,
        ],
      },
      {
        heading: 'Availability and warranty',
        body: [
          'We provide the app "as is" and "as available". We may change or discontinue features. To the extent permitted by law, we make no warranties, express or implied, including fitness for a particular purpose. Nothing in these terms limits rights you have as a consumer under the law of your country of residence that cannot be waived by contract.',
        ],
      },
      {
        heading: 'Liability',
        body: [
          'We are liable without limitation for intent and gross negligence, for injury to life, body or health, and where mandatory law (such as product liability law) requires. Otherwise, to the extent permitted by law, we are not liable for indirect or consequential damages or for loss of data stored on a Redmine server, whose availability and backups are the server operator’s responsibility.',
        ],
      },
      {
        heading: 'Apple App Store',
        body: [
          'If you downloaded the app from the Apple App Store, the following also applies:',
          {
            bullets: [
              'These terms are between you and us, not Apple. We, not Apple, are solely responsible for the app and its content.',
              'Apple has no obligation to provide maintenance or support for the app.',
              'If the app fails to conform to an applicable warranty, you may notify Apple and Apple will refund the purchase price (if any). To the maximum extent permitted by law, Apple has no other warranty obligation for the app.',
              'We, not Apple, are responsible for addressing any claims relating to the app, including product liability claims, claims that the app fails to meet legal or regulatory requirements, and consumer protection claims.',
              'We, not Apple, are responsible for investigating and defending any claim that the app infringes a third party’s intellectual property rights.',
              'You confirm that you are not located in a country subject to a U.S. Government embargo or designated as a "terrorist supporting" country, and are not on any U.S. Government list of prohibited or restricted parties.',
              'Apple and its subsidiaries are third-party beneficiaries of these terms and may enforce them against you.',
              'Where these terms do not cover something, Apple’s Standard End User License Agreement applies: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/',
            ],
          },
        ],
      },
      {
        heading: 'Changes and termination',
        body: [
          'We may update these terms; the new version applies from its effective date, and continuing to use the app means you accept it. You may stop using the app at any time by uninstalling it. Your licence ends automatically if you breach these terms.',
        ],
      },
      {
        heading: 'Governing law',
        body: [
          law
            ? `These terms are governed by the law of ${law}. If you are a consumer, you also keep the protection of the mandatory laws of your country of residence, and you may bring claims in the courts there.`
            : 'If you are a consumer, you keep the protection of the mandatory laws of your country of residence, and you may bring claims in the courts there.',
        ],
      },
      {
        heading: 'Contact',
        body: [
          `Questions about these terms: ${contactLine}.`,
          ...(filled(APP_INFO.termsUrl)
            ? [`The current version is also published at ${APP_INFO.termsUrl}`]
            : []),
        ],
      },
    ],
  };
}

export function legalNotice(): LegalDocument {
  const rows: [string, string | undefined][] = [
    ['Registered in', filled(developer.register)],
    ['Registration number', filled(developer.registrationNumber)],
    ['Tax number', filled(developer.taxNumber)],
    ['VAT ID', filled(developer.vatId) ?? 'Not VAT-registered'],
    ['Share capital', filled(developer.shareCapital)],
    ['Website', filled(developer.website)],
  ];
  return {
    title: 'Legal Notice',
    effectiveDate: APP_INFO.legalEffectiveDate,
    sections: [
      {
        heading: 'Publisher',
        body: [{ bullets: publisherLines() }],
      },
      ...(rows.some(([, value]) => value)
        ? [
            {
              heading: 'Company details',
              body: [
                {
                  bullets: rows
                    .filter(([, value]) => value)
                    .map(([label, value]) => `${label}: ${value}`),
                },
              ],
            },
          ]
        : []),
      {
        heading: 'Responsible for content',
        body: [`${developer.name}, at the address above.`],
      },
      {
        heading: 'Third-party content',
        body: [
          'Issues, projects, comments and other content shown in the app come from the Redmine server you connect to. Its operator is responsible for that content.',
          `Redmine is a trademark of its respective owner. ${appName} is not affiliated with, endorsed by or sponsored by the Redmine project.`,
        ],
      },
    ],
  };
}
