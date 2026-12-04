/**
 * Starter rule set. Requirements are paraphrased with citations; review with a designer
 * before relying on them for client work. reviewedBy "seed" marks rules that still need
 * agency review. Rules are data: add guidelines here (or load them from a database) without
 * touching the compiler unless a new rule kind is needed.
 */

import type { Rule } from './rules.ts';

export const STARTER_RULES: Rule[] = [
  {
    "id": "wcag22.1.4.3.text",
    "title": "Text contrast at least 4.5:1",
    "severity": "error",
    "level": "AA",
    "params": {
      "kind": "contrast",
      "usage": [
        "text",
        "on-action"
      ],
      "minRatio": 4.5
    },
    "source": {
      "kind": "standard",
      "name": "W3C WCAG 2.2",
      "section": "SC 1.4.3 Contrast (Minimum)",
      "url": "https://www.w3.org/TR/WCAG22/#contrast-minimum"
    },
    "status": "approved",
    "reviewedBy": "seed"
  },
  {
    "id": "wcag22.1.4.3.large",
    "title": "Large text contrast at least 3:1",
    "severity": "error",
    "level": "AA",
    "params": {
      "kind": "contrast",
      "usage": [
        "large-text"
      ],
      "minRatio": 3
    },
    "source": {
      "kind": "standard",
      "name": "W3C WCAG 2.2",
      "section": "SC 1.4.3 Contrast (Minimum)",
      "url": "https://www.w3.org/TR/WCAG22/#contrast-minimum"
    },
    "status": "approved",
    "reviewedBy": "seed"
  },
  {
    "id": "wcag22.1.4.11",
    "title": "UI components and focus indicators at least 3:1",
    "severity": "error",
    "level": "AA",
    "params": {
      "kind": "contrast",
      "usage": [
        "non-text",
        "action"
      ],
      "minRatio": 3
    },
    "source": {
      "kind": "standard",
      "name": "W3C WCAG 2.2",
      "section": "SC 1.4.11 Non-text Contrast",
      "url": "https://www.w3.org/TR/WCAG22/#non-text-contrast"
    },
    "status": "approved",
    "reviewedBy": "seed"
  },
  {
    "id": "wcag22.1.4.6",
    "title": "Enhanced text contrast 7:1",
    "severity": "info",
    "level": "AAA",
    "params": {
      "kind": "contrast",
      "usage": [
        "text"
      ],
      "minRatio": 7
    },
    "source": {
      "kind": "standard",
      "name": "W3C WCAG 2.2",
      "section": "SC 1.4.6 Contrast (Enhanced)",
      "url": "https://www.w3.org/TR/WCAG22/#contrast-enhanced"
    },
    "status": "approved",
    "reviewedBy": "seed"
  },
  {
    "id": "wcag22.2.5.8",
    "title": "Pointer targets at least 24×24 CSS px",
    "severity": "error",
    "level": "AA",
    "params": {
      "kind": "min-control-height",
      "min": 24
    },
    "source": {
      "kind": "standard",
      "name": "W3C WCAG 2.2",
      "section": "SC 2.5.8 Target Size (Minimum)",
      "url": "https://www.w3.org/TR/WCAG22/#target-size-minimum"
    },
    "status": "approved",
    "reviewedBy": "seed"
  },
  {
    "id": "wcag22.2.5.5",
    "title": "Enhanced pointer targets 44×44 CSS px",
    "severity": "info",
    "level": "AAA",
    "params": {
      "kind": "min-control-height",
      "min": 44
    },
    "source": {
      "kind": "standard",
      "name": "W3C WCAG 2.2",
      "section": "SC 2.5.5 Target Size (Enhanced)",
      "url": "https://www.w3.org/TR/WCAG22/#target-size-enhanced"
    },
    "status": "approved",
    "reviewedBy": "seed"
  },
  {
    "id": "ios.hig.touch-target",
    "title": "iOS controls at least 44×44 pt",
    "severity": "warning",
    "channels": [
      "ios"
    ],
    "params": {
      "kind": "min-control-height",
      "min": 44
    },
    "source": {
      "kind": "platform-guideline",
      "name": "Apple Human Interface Guidelines",
      "section": "Accessibility — control and hit-target sizes",
      "url": "https://developer.apple.com/design/human-interface-guidelines/accessibility"
    },
    "status": "approved",
    "reviewedBy": "seed"
  },
  {
    "id": "android.touch-target",
    "title": "Android touch targets at least 48×48 dp",
    "severity": "warning",
    "channels": [
      "android"
    ],
    "params": {
      "kind": "min-control-height",
      "min": 48
    },
    "source": {
      "kind": "platform-guideline",
      "name": "Android Developers — Accessibility",
      "section": "Touch target size",
      "url": "https://developer.android.com/guide/topics/ui/accessibility"
    },
    "status": "approved",
    "reviewedBy": "seed"
  },
  {
    "id": "ios.dynamic-type",
    "title": "iOS text maps to a Dynamic Type style",
    "severity": "warning",
    "channels": [
      "ios"
    ],
    "params": {
      "kind": "platform-style-mapped"
    },
    "source": {
      "kind": "platform-guideline",
      "name": "Apple Human Interface Guidelines",
      "section": "Typography — Dynamic Type",
      "url": "https://developer.apple.com/design/human-interface-guidelines/typography"
    },
    "status": "approved",
    "reviewedBy": "seed"
  },
  {
    "id": "web.body-min-16",
    "title": "Body text at least 16px on the web",
    "severity": "warning",
    "channels": [
      "web",
      "website"
    ],
    "params": {
      "kind": "min-font-size",
      "tokens": [
        "body/md"
      ],
      "min": 16
    },
    "source": {
      "kind": "best-practice",
      "name": "DS Studio playbook",
      "section": "Web typography defaults"
    },
    "status": "approved",
    "reviewedBy": "seed"
  },
  {
    "id": "email.safe-fonts",
    "title": "Email uses widely supported font stacks",
    "severity": "warning",
    "channels": [
      "email"
    ],
    "params": {
      "kind": "font-family-allowlist",
      "allowed": [
        "Arial",
        "Helvetica",
        "Georgia",
        "Times New Roman",
        "Verdana",
        "Tahoma",
        "Trebuchet MS",
        "Courier New"
      ]
    },
    "source": {
      "kind": "best-practice",
      "name": "DS Studio playbook",
      "section": "Email rendering defaults"
    },
    "status": "approved",
    "reviewedBy": "seed"
  },
  {
    "id": "email.max-display",
    "title": "Email headlines no larger than 32px",
    "severity": "info",
    "channels": [
      "email"
    ],
    "params": {
      "kind": "max-font-size",
      "max": 32
    },
    "source": {
      "kind": "best-practice",
      "name": "DS Studio playbook",
      "section": "Email rendering defaults"
    },
    "status": "approved",
    "reviewedBy": "seed"
  },
  {
    "id": "brand.typeface-license",
    "title": "Brand typefaces are licensed for every channel",
    "severity": "warning",
    "params": {
      "kind": "typeface-license"
    },
    "source": {
      "kind": "best-practice",
      "name": "DS Studio playbook",
      "section": "Font licensing"
    },
    "status": "approved",
    "reviewedBy": "seed"
  }
];
