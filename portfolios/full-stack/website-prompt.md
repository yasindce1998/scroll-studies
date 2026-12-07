# ONE CLICK, END TO END — Full-Stack Developer Portfolio Rebuild Prompt

Restore this finished site in the current empty project directory. Each `## File:` block is authoritative for its path. Write all text verbatim, excluding fences; decode base64 blocks to bytes. Preserve the supplied lockfile, implementation, copy, accessibility attributes, and artwork. Every illustration is local inline SVG or HTML/CSS. There is no asset download or external runtime dependency.

## What you’re rebuilding

One slot. Two browsers. Follow a booking to the database and see what a second client reads from an older calendar.

The project is an editable sample portfolio. Identity, contact, and project copy live in `src/content.ts`. Scroll moves a deterministic desktop scene; phones, short viewports, and reduced-motion users get a normal-flow transcript and the same working demo.

## Build and verify

1. Extract every file below. If the companion extractor is available, run `python3 tools/rebuild.py portfolios/full-stack/website-prompt.md ./rebuilds/full-stack` from the repository root, then enter the new directory. The extractor verifies every SHA-256. The prompt can also be used on its own by writing each block.
2. Use Node.js 26.10.0 and npm 11.19.1, then run `npm ci`, `npm run lint`, and `npm run build`.
3. Install the pinned test browser with `npx playwright install chromium` if it is not cached. Run `npm test`; the suite starts a production preview on port 4173 (`PORT` can select a different port for tests). For manual inspection run `npm run preview`.
4. Use the included headless Chromium baselines at device scale 1. For a platform with different system fonts, report visual discrepancies separately; don't regenerate the supplied screenshots as a substitute for checking them.
5. Optional cross-browser verification: install with `npx playwright install firefox webkit`, then run `BROWSER=firefox npm test` and `BROWSER=webkit npm test`. Both configurations run the behavior and layout checks. Screenshot assertions use Chromium only.

The portfolio has a local SQLite-backed API. By default the preview persists bookings in `~/.local/state/scrolltide-full-stack/bookings.sqlite` (or below `XDG_STATE_HOME`). Provide a different filename via `BOOKING_DB` for a fresh replay. Browser tests use temporary or test-only storage.

## Acceptance checks

- The ordered sections are intro, case study, interactive demo, selected work, and contact. Deep-link `#demo` and verify the Work link skips the scene.
- The browser suite checks 320×568, 390×844, 768×1024, 1440×900, 844×390, and 960×680; it tests live resizing, reduced motion, text and control bounds, and forward/reverse scrubbing.
- The scene check verifies visible states at p = .10, .28, .47, .56, .67, .77, .93, .77, .56, .28, then seeks back to the initial checkpoint. The role-specific behavior and mobile capture setup are executable in `tests/behavior.mjs`.
- Compare the desktop hero, a desktop scene frame, and a mobile demo checkpoint with the included PNGs. Wait for fonts, decoded images, and painted frames. Report actual passes, failures, and unavailable checks.

## Source and reference files

## File: `index.html`
SHA-256: `bd8acc8517d00ac195e6066652d4dcc2e9277380737dc607352b11099f9fb6ac`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#F6F3ED" />
    <meta name="description" content="Follow a booking to the database and see what a second client reads from an older calendar." />
    <title>One Click, End to End — Full-Stack Developer</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

## File: `package.json`
SHA-256: `723563e7d5abed2da7fec8625a58c97ee57aa810e8b81ea44cc71e105934168d`

```json
{
  "name": "scrolltide-full-stack",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=26.10.0"
  },
  "scripts": {
    "dev": "node server.mjs dev",
    "lint": "tsc --noEmit",
    "build": "vite build",
    "preview": "node server.mjs preview",
    "test": "playwright test",
    "capture": "playwright test --update-snapshots=all"
  },
  "dependencies": {
    "react": "19.2.6",
    "react-dom": "19.2.6"
  },
  "devDependencies": {
    "@playwright/test": "1.65.1",
    "@types/react": "19.2.15",
    "@types/react-dom": "19.2.3",
    "typescript": "5.9.3",
    "vite": "6.4.6"
  }
}
```

## File: `package-lock.json`
SHA-256: `9432aa7b738578a979497cbd2381b55825ea61dc068e90e727c7fcac292a2720`

```json
{
  "name": "scrolltide-full-stack",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scrolltide-full-stack",
      "version": "1.0.0",
      "dependencies": {
        "react": "19.2.6",
        "react-dom": "19.2.6"
      },
      "devDependencies": {
        "@playwright/test": "1.65.1",
        "@types/react": "19.2.15",
        "@types/react-dom": "19.2.3",
        "typescript": "5.9.3",
        "vite": "6.4.6"
      },
      "engines": {
        "node": ">=26.10.0"
      }
    },
    "node_modules/@esbuild/aix-ppc64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/aix-ppc64/-/aix-ppc64-0.25.12.tgz",
      "integrity": "sha512-Hhmwd6CInZ3dwpuGTF8fJG6yoWmsToE+vYgD4nytZVxcu1ulHpUQRAB1UJ8+N1Am3Mz4+xOByoQoSZf4D+CpkA==",
      "cpu": [
        "ppc64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "aix"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/android-arm": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/android-arm/-/android-arm-0.25.12.tgz",
      "integrity": "sha512-VJ+sKvNA/GE7Ccacc9Cha7bpS8nyzVv0jdVgwNDaR4gDMC/2TTRc33Ip8qrNYUcpkOHUT5OZ0bUcNNVZQ9RLlg==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/android-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/android-arm64/-/android-arm64-0.25.12.tgz",
      "integrity": "sha512-6AAmLG7zwD1Z159jCKPvAxZd4y/VTO0VkprYy+3N2FtJ8+BQWFXU+OxARIwA46c5tdD9SsKGZ/1ocqBS/gAKHg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/android-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/android-x64/-/android-x64-0.25.12.tgz",
      "integrity": "sha512-5jbb+2hhDHx5phYR2By8GTWEzn6I9UqR11Kwf22iKbNpYrsmRB18aX/9ivc5cabcUiAT/wM+YIZ6SG9QO6a8kg==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/darwin-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/darwin-arm64/-/darwin-arm64-0.25.12.tgz",
      "integrity": "sha512-N3zl+lxHCifgIlcMUP5016ESkeQjLj/959RxxNYIthIg+CQHInujFuXeWbWMgnTo4cp5XVHqFPmpyu9J65C1Yg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/darwin-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/darwin-x64/-/darwin-x64-0.25.12.tgz",
      "integrity": "sha512-HQ9ka4Kx21qHXwtlTUVbKJOAnmG1ipXhdWTmNXiPzPfWKpXqASVcWdnf2bnL73wgjNrFXAa3yYvBSd9pzfEIpA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/freebsd-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/freebsd-arm64/-/freebsd-arm64-0.25.12.tgz",
      "integrity": "sha512-gA0Bx759+7Jve03K1S0vkOu5Lg/85dou3EseOGUes8flVOGxbhDDh/iZaoek11Y8mtyKPGF3vP8XhnkDEAmzeg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "freebsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/freebsd-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/freebsd-x64/-/freebsd-x64-0.25.12.tgz",
      "integrity": "sha512-TGbO26Yw2xsHzxtbVFGEXBFH0FRAP7gtcPE7P5yP7wGy7cXK2oO7RyOhL5NLiqTlBh47XhmIUXuGciXEqYFfBQ==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "freebsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-arm": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-arm/-/linux-arm-0.25.12.tgz",
      "integrity": "sha512-lPDGyC1JPDou8kGcywY0YILzWlhhnRjdof3UlcoqYmS9El818LLfJJc3PXXgZHrHCAKs/Z2SeZtDJr5MrkxtOw==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-arm64/-/linux-arm64-0.25.12.tgz",
      "integrity": "sha512-8bwX7a8FghIgrupcxb4aUmYDLp8pX06rGh5HqDT7bB+8Rdells6mHvrFHHW2JAOPZUbnjUpKTLg6ECyzvas2AQ==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-ia32": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-ia32/-/linux-ia32-0.25.12.tgz",
      "integrity": "sha512-0y9KrdVnbMM2/vG8KfU0byhUN+EFCny9+8g202gYqSSVMonbsCfLjUO+rCci7pM0WBEtz+oK/PIwHkzxkyharA==",
      "cpu": [
        "ia32"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-loong64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-loong64/-/linux-loong64-0.25.12.tgz",
      "integrity": "sha512-h///Lr5a9rib/v1GGqXVGzjL4TMvVTv+s1DPoxQdz7l/AYv6LDSxdIwzxkrPW438oUXiDtwM10o9PmwS/6Z0Ng==",
      "cpu": [
        "loong64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-mips64el": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-mips64el/-/linux-mips64el-0.25.12.tgz",
      "integrity": "sha512-iyRrM1Pzy9GFMDLsXn1iHUm18nhKnNMWscjmp4+hpafcZjrr2WbT//d20xaGljXDBYHqRcl8HnxbX6uaA/eGVw==",
      "cpu": [
        "mips64el"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-ppc64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-ppc64/-/linux-ppc64-0.25.12.tgz",
      "integrity": "sha512-9meM/lRXxMi5PSUqEXRCtVjEZBGwB7P/D4yT8UG/mwIdze2aV4Vo6U5gD3+RsoHXKkHCfSxZKzmDssVlRj1QQA==",
      "cpu": [
        "ppc64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-riscv64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-riscv64/-/linux-riscv64-0.25.12.tgz",
      "integrity": "sha512-Zr7KR4hgKUpWAwb1f3o5ygT04MzqVrGEGXGLnj15YQDJErYu/BGg+wmFlIDOdJp0PmB0lLvxFIOXZgFRrdjR0w==",
      "cpu": [
        "riscv64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-s390x": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-s390x/-/linux-s390x-0.25.12.tgz",
      "integrity": "sha512-MsKncOcgTNvdtiISc/jZs/Zf8d0cl/t3gYWX8J9ubBnVOwlk65UIEEvgBORTiljloIWnBzLs4qhzPkJcitIzIg==",
      "cpu": [
        "s390x"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-x64/-/linux-x64-0.25.12.tgz",
      "integrity": "sha512-uqZMTLr/zR/ed4jIGnwSLkaHmPjOjJvnm6TVVitAa08SLS9Z0VM8wIRx7gWbJB5/J54YuIMInDquWyYvQLZkgw==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/netbsd-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/netbsd-arm64/-/netbsd-arm64-0.25.12.tgz",
      "integrity": "sha512-xXwcTq4GhRM7J9A8Gv5boanHhRa/Q9KLVmcyXHCTaM4wKfIpWkdXiMog/KsnxzJ0A1+nD+zoecuzqPmCRyBGjg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "netbsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/netbsd-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/netbsd-x64/-/netbsd-x64-0.25.12.tgz",
      "integrity": "sha512-Ld5pTlzPy3YwGec4OuHh1aCVCRvOXdH8DgRjfDy/oumVovmuSzWfnSJg+VtakB9Cm0gxNO9BzWkj6mtO1FMXkQ==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "netbsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/openbsd-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/openbsd-arm64/-/openbsd-arm64-0.25.12.tgz",
      "integrity": "sha512-fF96T6KsBo/pkQI950FARU9apGNTSlZGsv1jZBAlcLL1MLjLNIWPBkj5NlSz8aAzYKg+eNqknrUJ24QBybeR5A==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openbsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/openbsd-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/openbsd-x64/-/openbsd-x64-0.25.12.tgz",
      "integrity": "sha512-MZyXUkZHjQxUvzK7rN8DJ3SRmrVrke8ZyRusHlP+kuwqTcfWLyqMOE3sScPPyeIXN/mDJIfGXvcMqCgYKekoQw==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openbsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/openharmony-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/openharmony-arm64/-/openharmony-arm64-0.25.12.tgz",
      "integrity": "sha512-rm0YWsqUSRrjncSXGA7Zv78Nbnw4XL6/dzr20cyrQf7ZmRcsovpcRBdhD43Nuk3y7XIoW2OxMVvwuRvk9XdASg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openharmony"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/sunos-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/sunos-x64/-/sunos-x64-0.25.12.tgz",
      "integrity": "sha512-3wGSCDyuTHQUzt0nV7bocDy72r2lI33QL3gkDNGkod22EsYl04sMf0qLb8luNKTOmgF/eDEDP5BFNwoBKH441w==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "sunos"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/win32-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/win32-arm64/-/win32-arm64-0.25.12.tgz",
      "integrity": "sha512-rMmLrur64A7+DKlnSuwqUdRKyd3UE7oPJZmnljqEptesKM8wx9J8gx5u0+9Pq0fQQW8vqeKebwNXdfOyP+8Bsg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/win32-ia32": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/win32-ia32/-/win32-ia32-0.25.12.tgz",
      "integrity": "sha512-HkqnmmBoCbCwxUKKNPBixiWDGCpQGVsrQfJoVGYLPT41XWF8lHuE5N6WhVia2n4o5QK5M4tYr21827fNhi4byQ==",
      "cpu": [
        "ia32"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/win32-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/win32-x64/-/win32-x64-0.25.12.tgz",
      "integrity": "sha512-alJC0uCZpTFrSL0CCDjcgleBXPnCrEAhTBILpeAp7M/OFgoqtAetfBzX0xM00MUsVVPpVjlPuMbREqnZCXaTnA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@playwright/test": {
      "version": "1.65.1",
      "resolved": "https://registry.npmjs.org/@playwright/test/-/test-1.65.1.tgz",
      "integrity": "sha512-y+NCIRm2LvY4slUVWvGh1nujJ8RF/hEisIsq2mtUPgdQC4L701bq5hZGMhrpeXjACvwvO9tj5dJqhvM6TP9lbw==",
      "dev": true,
      "license": "Apache-2.0",
      "dependencies": {
        "playwright": "1.65.1"
      },
      "bin": {
        "playwright": "cli.js"
      },
      "engines": {
        "node": ">=20"
      }
    },
    "node_modules/@rollup/rollup-android-arm-eabi": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-android-arm-eabi/-/rollup-android-arm-eabi-4.69.3.tgz",
      "integrity": "sha512-WDG3WNktJVR+OTqdP/OrBg2b+JXXIgIZ+Ppzp7gjaRK9C59fn3vcFhUqjtxiscE9lygTYP3EFxY9xTLUfEFRaw==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ]
    },
    "node_modules/@rollup/rollup-android-arm64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-android-arm64/-/rollup-android-arm64-4.69.3.tgz",
      "integrity": "sha512-D5NgwE943sMSNRGoWFg9r2jPUG7EWk0/BYNgG3C/lIHAqY1M+GTA7EvQtCAJxKUv6gtb4lBOvx/0+8GS6yOIdA==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ]
    },
    "node_modules/@rollup/rollup-android-x64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-android-x64/-/rollup-android-x64-4.69.3.tgz",
      "integrity": "sha512-qT8AKzfYdZfAsoI/UFggqr1ghJfhW9GgGgDHTrYDviKvgGzqcteSjfaK0AwwJtbnbLu+FrMGF7RlGXfrZ1uFuA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ]
    },
    "node_modules/@rollup/rollup-darwin-arm64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-darwin-arm64/-/rollup-darwin-arm64-4.69.3.tgz",
      "integrity": "sha512-UdQ9EDKcIyJEyQ7rKcxwfTVZt4SoM4o2NxTEWb6WFSK2SDEJKMEXjkEd6csGOfzKnr8xBUAtOLN7WnocRSjqdQ==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ]
    },
    "node_modules/@rollup/rollup-darwin-x64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-darwin-x64/-/rollup-darwin-x64-4.69.3.tgz",
      "integrity": "sha512-i1a4Erge+lLWo3sSlwX9LU/KK4CkaLZe7kvCc6Fc8NNKiW6mRcXcebRze9pPdGyfdA5SVcnl9pxekXK4O+Gbcw==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ]
    },
    "node_modules/@rollup/rollup-freebsd-arm64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-freebsd-arm64/-/rollup-freebsd-arm64-4.69.3.tgz",
      "integrity": "sha512-w30OkToJS0ed5UEqXBu61gg8/adzmcnvOc7qoZi+92FsOYtVmLlQGHeVqBn9GGiruk2aiDJpd1fMHwZhOhj8rw==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "freebsd"
      ]
    },
    "node_modules/@rollup/rollup-freebsd-x64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-freebsd-x64/-/rollup-freebsd-x64-4.69.3.tgz",
      "integrity": "sha512-Ze4Bo4axd2xzxG72ltgQtOcRuY1zyw47Z8bye5gDwgehBglMA0AQwGy2dL1MZ4ZutjdImwVc8jbL/geawm3wjA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "freebsd"
      ]
    },
    "node_modules/@rollup/rollup-linux-arm-gnueabihf": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm-gnueabihf/-/rollup-linux-arm-gnueabihf-4.69.3.tgz",
      "integrity": "sha512-hzMaEmx1VYvlfesicuLSI58962aaPvwK+J8Ksi1Qqy6GfM/Nsq8IDKYzw/Mg3DI5JlCwnuEcPj9ymzsAtk+sPA==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-arm-musleabihf": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm-musleabihf/-/rollup-linux-arm-musleabihf-4.69.3.tgz",
      "integrity": "sha512-EZRv+RnscDTuXinvItllk8VNO81mdYjWlupt1QexTPOuSt9UDkRHH6C2ArJBiNyaHqxA/dDAuK3vWAFKLmMgAA==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-arm64-gnu": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm64-gnu/-/rollup-linux-arm64-gnu-4.69.3.tgz",
      "integrity": "sha512-8TNXGRkMqZ7QIL3KvpL0MXGE1ueqWnm1I40CQijo6G/CCKzoMUOsMdVmfgjPGl/G22+FtQMb3+6Moc6obmZ5vQ==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-arm64-musl": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm64-musl/-/rollup-linux-arm64-musl-4.69.3.tgz",
      "integrity": "sha512-VWRKTMZq9N9EWxDRYgLAxE4Ory+O9ZO7+m0RjWlTjhtEF9V9ts/fnfgEjDisF2wYmmJA40c98HuREBlIT29S+w==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-loong64-gnu": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-loong64-gnu/-/rollup-linux-loong64-gnu-4.69.3.tgz",
      "integrity": "sha512-UNm9BN6OuckVOAYvsDT0JHGQF3Lt7gjcrZL5JzmR8JvzfMb4SGjUcWtBL+fkUjdwT81vsBvUyZMZCman6dwNxw==",
      "cpu": [
        "loong64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-loong64-musl": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-loong64-musl/-/rollup-linux-loong64-musl-4.69.3.tgz",
      "integrity": "sha512-8w6fC76ChAodM1ZAEdpNlIkV7jq+HDHpa1xawVfOdwFsgWVWQkKcYa36bFlo58PWxfinMEuMWnyyWl4Ro3mjZA==",
      "cpu": [
        "loong64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-ppc64-gnu": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-ppc64-gnu/-/rollup-linux-ppc64-gnu-4.69.3.tgz",
      "integrity": "sha512-5J/hPeDhQ8hZLRpmaNpzI5G4fT0qQQC47uj1dwCdJwd8/yk8v0aiZJ0V+Sw4HGiScgMBANKVZyrzedHqRCilIQ==",
      "cpu": [
        "ppc64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-ppc64-musl": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-ppc64-musl/-/rollup-linux-ppc64-musl-4.69.3.tgz",
      "integrity": "sha512-MBOWof2RZbbM2gTUagZsEwmIUAesxvB2zxnX3Af4M69NVdqDvGEXGkV8zYfXjLoJjiU7J1mzDHABmXhz5jMlZQ==",
      "cpu": [
        "ppc64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-riscv64-gnu": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-riscv64-gnu/-/rollup-linux-riscv64-gnu-4.69.3.tgz",
      "integrity": "sha512-pzpggub9hyhZ89uAcXORCg6loWFoQOoTFatNpcJuiCqRdQvQa1oK37eG+vnVdFbULAzIuRlMZu23l3433OZi1g==",
      "cpu": [
        "riscv64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-riscv64-musl": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-riscv64-musl/-/rollup-linux-riscv64-musl-4.69.3.tgz",
      "integrity": "sha512-kUlaRxOwQKcdLSo2CrHpTVFZaKrrEONZz6yDmX2UUgzSsIUvNPGlgGEQ6mxBwCYWzIrXWtu0nILkYIc+5dZWDA==",
      "cpu": [
        "riscv64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-s390x-gnu": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-s390x-gnu/-/rollup-linux-s390x-gnu-4.69.3.tgz",
      "integrity": "sha512-N/xL1PKN8D+CIX6/Mdnkr/T5FuZVzov5JbzQiGGaMlsVdPBi9If0qN8E91p3ex/JT9nCYKe9WNrKeml7xi87lg==",
      "cpu": [
        "s390x"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-x64-gnu": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-x64-gnu/-/rollup-linux-x64-gnu-4.69.3.tgz",
      "integrity": "sha512-uBpTadP1uQZZvVe+AV4dsTwNfs1H92Ra231OcHW2PVOYdW83PS899Wr3bXGbJO5erxWVfiZ70oPnhCPJ5utL3A==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-x64-musl": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-x64-musl/-/rollup-linux-x64-musl-4.69.3.tgz",
      "integrity": "sha512-4MWQvR0w9Ao4REGwJoFZxKKtU//Bd6vl0wIexJaG0EhxbrzMdIKotNkih+qJxlZjdJHf6/W3ETZ0CrEXeNTTcQ==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-openbsd-x64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-openbsd-x64/-/rollup-openbsd-x64-4.69.3.tgz",
      "integrity": "sha512-GC5b98fZgnb4MD0GSO/7XFVK7z2m/geaVS4CATdb7QA1VetuXhQJxTdlJblk4uriCmS9oexARH2fVbWR+FQOLA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openbsd"
      ]
    },
    "node_modules/@rollup/rollup-openharmony-arm64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-openharmony-arm64/-/rollup-openharmony-arm64-4.69.3.tgz",
      "integrity": "sha512-jrsZxYM1Zyr0QXuHVHoRGC6tvqakkr96Vvy2eM8HYqxtmlWpjITW7pCEzDkg/X/IjLuUdyGJ693E4WJ5NcUXxQ==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openharmony"
      ]
    },
    "node_modules/@rollup/rollup-win32-arm64-msvc": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-arm64-msvc/-/rollup-win32-arm64-msvc-4.69.3.tgz",
      "integrity": "sha512-SnAwiYVNy5lfxVL7BQhtg3UbrAvAhSSonI342A5JbrznG6t8VvvkCDyLRXypQsRBvxIBVDrelpgR9yDIAlwS4w==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ]
    },
    "node_modules/@rollup/rollup-win32-ia32-msvc": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-ia32-msvc/-/rollup-win32-ia32-msvc-4.69.3.tgz",
      "integrity": "sha512-85tt4vmTGSq04BsY0FKnYif4JHD2aR+MeoC1cUbdZkTvjOIYO3iHmPTpOf2nOympL6yZngvJjLmeoBzUsGUJmA==",
      "cpu": [
        "ia32"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ]
    },
    "node_modules/@rollup/rollup-win32-x64-gnu": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-x64-gnu/-/rollup-win32-x64-gnu-4.69.3.tgz",
      "integrity": "sha512-IpRuzCYcIfSNxcqHertICkJ7JSHM74TeN5lGleOE1jGK9dPphyIB2EfFud/8oZRrt3CVd3z10UIRzLJQflnVcg==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ]
    },
    "node_modules/@rollup/rollup-win32-x64-msvc": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-x64-msvc/-/rollup-win32-x64-msvc-4.69.3.tgz",
      "integrity": "sha512-dyv+ETPjCDTn03T5ZAnk+OvB+4+yg1onKgTb7jjv9LQ8KEwcvUkZmIPtNTdreULsKX0Amaod6C2W1iSFseTiwQ==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ]
    },
    "node_modules/@types/estree": {
      "version": "1.0.11",
      "resolved": "https://registry.npmjs.org/@types/estree/-/estree-1.0.11.tgz",
      "integrity": "sha512-YBdNe5JcjYR0sPhJW1QIeRCmI11YhYvaRuGCs9+WCeTTb+Yhb2BE2XMe5/wAqF10FK5g3+q1PDhQABfT7aX0gg==",
      "dev": true,
      "license": "MIT"
    },
    "node_modules/@types/react": {
      "version": "19.2.15",
      "resolved": "https://registry.npmjs.org/@types/react/-/react-19.2.15.tgz",
      "integrity": "sha512-eRwcGNHve+E8qtEQSSRl6urh+rFop4v8gm6O8rGv25CodbvFdLjA1vVQ1KkiFE0w0UPOnb8tDiFKL5lp0rtY5Q==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "csstype": "^3.2.2"
      }
    },
    "node_modules/@types/react-dom": {
      "version": "19.2.3",
      "resolved": "https://registry.npmjs.org/@types/react-dom/-/react-dom-19.2.3.tgz",
      "integrity": "sha512-jp2L/eY6fn+KgVVQAOqYItbF0VY/YApe5Mz2F0aykSO8gx31bYCZyvSeYxCHKvzHG5eZjc+zyaS5BrBWya2+kQ==",
      "dev": true,
      "license": "MIT",
      "peerDependencies": {
        "@types/react": "^19.2.0"
      }
    },
    "node_modules/csstype": {
      "version": "3.2.4",
      "resolved": "https://registry.npmjs.org/csstype/-/csstype-3.2.4.tgz",
      "integrity": "sha512-PoKaoPzQapnEoqUSnHx1u6W6ku8CVEgKsnpmmzU3m1nwkidpPBQ8V/Zq2+bWNrsOKoKLwTGdbx6xF7BXP1zLVQ==",
      "dev": true,
      "license": "MIT"
    },
    "node_modules/esbuild": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/esbuild/-/esbuild-0.25.12.tgz",
      "integrity": "sha512-bbPBYYrtZbkt6Os6FiTLCTFxvq4tt3JKall1vRwshA3fdVztsLAatFaZobhkBC8/BrPetoa0oksYoKXoG4ryJg==",
      "dev": true,
      "hasInstallScript": true,
      "license": "MIT",
      "bin": {
        "esbuild": "bin/esbuild"
      },
      "engines": {
        "node": ">=18"
      },
      "optionalDependencies": {
        "@esbuild/aix-ppc64": "0.25.12",
        "@esbuild/android-arm": "0.25.12",
        "@esbuild/android-arm64": "0.25.12",
        "@esbuild/android-x64": "0.25.12",
        "@esbuild/darwin-arm64": "0.25.12",
        "@esbuild/darwin-x64": "0.25.12",
        "@esbuild/freebsd-arm64": "0.25.12",
        "@esbuild/freebsd-x64": "0.25.12",
        "@esbuild/linux-arm": "0.25.12",
        "@esbuild/linux-arm64": "0.25.12",
        "@esbuild/linux-ia32": "0.25.12",
        "@esbuild/linux-loong64": "0.25.12",
        "@esbuild/linux-mips64el": "0.25.12",
        "@esbuild/linux-ppc64": "0.25.12",
        "@esbuild/linux-riscv64": "0.25.12",
        "@esbuild/linux-s390x": "0.25.12",
        "@esbuild/linux-x64": "0.25.12",
        "@esbuild/netbsd-arm64": "0.25.12",
        "@esbuild/netbsd-x64": "0.25.12",
        "@esbuild/openbsd-arm64": "0.25.12",
        "@esbuild/openbsd-x64": "0.25.12",
        "@esbuild/openharmony-arm64": "0.25.12",
        "@esbuild/sunos-x64": "0.25.12",
        "@esbuild/win32-arm64": "0.25.12",
        "@esbuild/win32-ia32": "0.25.12",
        "@esbuild/win32-x64": "0.25.12"
      }
    },
    "node_modules/fdir": {
      "version": "6.5.0",
      "resolved": "https://registry.npmjs.org/fdir/-/fdir-6.5.0.tgz",
      "integrity": "sha512-tIbYtZbucOs0BRGqPJkshJUYdL+SDH7dVM8gjy+ERp3WAUjLEFJE+02kanyHtwjWOnwrKYBiwAmM0p4kLJAnXg==",
      "dev": true,
      "license": "MIT",
      "engines": {
        "node": ">=12.0.0"
      },
      "peerDependencies": {
        "picomatch": "^3 || ^4"
      },
      "peerDependenciesMeta": {
        "picomatch": {
          "optional": true
        }
      }
    },
    "node_modules/fsevents": {
      "version": "2.3.3",
      "resolved": "https://registry.npmjs.org/fsevents/-/fsevents-2.3.3.tgz",
      "integrity": "sha512-5xoDfX+fL7faATnagmWPpbFtwh/R77WmMMqqHGS65C3vvB0YHrgF+B1YmZ3441tMj5n63k0212XNoJwzlhffQw==",
      "dev": true,
      "hasInstallScript": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ],
      "engines": {
        "node": "^8.16.0 || ^10.6.0 || >=11.0.0"
      }
    },
    "node_modules/nanoid": {
      "version": "3.3.20",
      "resolved": "https://registry.npmjs.org/nanoid/-/nanoid-3.3.20.tgz",
      "integrity": "sha512-uKdg2G3GNCKQn9byYOpxbGqrT2fGO5KRt5J/8b3pok8rT6qxGWF6hxMyJiEYtAf+FVyYuD9hRaDqX5uPFYJ4ZQ==",
      "dev": true,
      "funding": [
        {
          "type": "github",
          "url": "https://github.com/sponsors/ai"
        }
      ],
      "license": "MIT",
      "bin": {
        "nanoid": "bin/nanoid.cjs"
      },
      "engines": {
        "node": "^10 || ^12 || ^13.7 || ^14 || >=15.0.1"
      }
    },
    "node_modules/picocolors": {
      "version": "1.1.1",
      "resolved": "https://registry.npmjs.org/picocolors/-/picocolors-1.1.1.tgz",
      "integrity": "sha512-xceH2snhtb5M9liqDsmEw56le376mTZkEX/jEb/RxNFyegNul7eNslCXP9FDj/Lcu0X8KEyMceP2ntpaHrDEVA==",
      "dev": true,
      "license": "ISC"
    },
    "node_modules/picomatch": {
      "version": "4.0.7",
      "resolved": "https://registry.npmjs.org/picomatch/-/picomatch-4.0.7.tgz",
      "integrity": "sha512-qcJu88Q2IWqJsDD529JKMdwGm/dvInW4HvQnRwiH9JtihJvzGOscDtHE3x1pBKeUOTysQ8kVmLnJ2kJu7yhcGA==",
      "dev": true,
      "license": "MIT",
      "engines": {
        "node": ">=12"
      },
      "funding": {
        "url": "https://github.com/sponsors/jonschlinkert"
      }
    },
    "node_modules/playwright": {
      "version": "1.65.1",
      "resolved": "https://registry.npmjs.org/playwright/-/playwright-1.65.1.tgz",
      "integrity": "sha512-vJ1FuoOrNwOKHUIVEvSt3jT1L+wjjDpwhwIstKtfvTh8XIG4FG4bIFuvNdMxi81LGfAhUgUZleVFaOLY4RIUUw==",
      "dev": true,
      "license": "Apache-2.0",
      "dependencies": {
        "playwright-core": "1.65.1"
      },
      "bin": {
        "playwright": "cli.js"
      },
      "engines": {
        "node": ">=20"
      }
    },
    "node_modules/playwright-core": {
      "version": "1.65.1",
      "resolved": "https://registry.npmjs.org/playwright-core/-/playwright-core-1.65.1.tgz",
      "integrity": "sha512-hqPpz7blSMPxWVdoeE1yiBSzXsKiVOd2k+kjCvmUywD2GPO2Dd9HfcWnq9NN0GHbNZDFgZ9JfBFr+X5/BLo0qw==",
      "dev": true,
      "license": "Apache-2.0",
      "bin": {
        "playwright-core": "cli.js"
      },
      "engines": {
        "node": ">=20"
      }
    },
    "node_modules/postcss": {
      "version": "8.5.34",
      "resolved": "https://registry.npmjs.org/postcss/-/postcss-8.5.34.tgz",
      "integrity": "sha512-P1Qzj0XXZjMda74C7qiVnBG90UKNbyNUAOeQRBW8X63RsIMV57gevRqjnkELdwtZ/S2/uQFksJhmwuN8xShLPw==",
      "dev": true,
      "funding": [
        {
          "type": "opencollective",
          "url": "https://opencollective.com/postcss/"
        },
        {
          "type": "tidelift",
          "url": "https://tidelift.com/funding/github/npm/postcss"
        },
        {
          "type": "github",
          "url": "https://github.com/sponsors/ai"
        }
      ],
      "license": "MIT",
      "dependencies": {
        "nanoid": "^3.3.20",
        "picocolors": "^1.1.1",
        "source-map-js": "^1.2.4"
      },
      "engines": {
        "node": "^10 || ^12 || >=14"
      }
    },
    "node_modules/react": {
      "version": "19.2.6",
      "resolved": "https://registry.npmjs.org/react/-/react-19.2.6.tgz",
      "integrity": "sha512-sfWGGfavi0xr8Pg0sVsyHMAOziVYKgPLNrS7ig+ivMNb3wbCBw3KxtflsGBAwD3gYQlE/AEZsTLgToRrSCjb0Q==",
      "license": "MIT",
      "engines": {
        "node": ">=0.10.0"
      }
    },
    "node_modules/react-dom": {
      "version": "19.2.6",
      "resolved": "https://registry.npmjs.org/react-dom/-/react-dom-19.2.6.tgz",
      "integrity": "sha512-0prMI+hvBbPjsWnxDLxlCGyM8PN6UuWjEUCYmZhO67xIV9Xasa/r/vDnq+Xyq4Lo27g8QSbO5YzARu0D1Sps3g==",
      "license": "MIT",
      "dependencies": {
        "scheduler": "^0.27.0"
      },
      "peerDependencies": {
        "react": "^19.2.6"
      }
    },
    "node_modules/rollup": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/rollup/-/rollup-4.69.3.tgz",
      "integrity": "sha512-IvHhlznYBMqePMsPb0Z5QLJIweHo4L6gQb5XC1cfmRDMNLfnx3bCLzcepRQFjVi5jXer4areo5CjcqSvab5ftA==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "@types/estree": "^1.0.10"
      },
      "bin": {
        "rollup": "dist/bin/rollup"
      },
      "engines": {
        "node": ">=18.0.0",
        "npm": ">=8.0.0"
      },
      "optionalDependencies": {
        "@rollup/rollup-android-arm-eabi": "4.69.3",
        "@rollup/rollup-android-arm64": "4.69.3",
        "@rollup/rollup-android-x64": "4.69.3",
        "@rollup/rollup-darwin-arm64": "4.69.3",
        "@rollup/rollup-darwin-x64": "4.69.3",
        "@rollup/rollup-freebsd-arm64": "4.69.3",
        "@rollup/rollup-freebsd-x64": "4.69.3",
        "@rollup/rollup-linux-arm-gnueabihf": "4.69.3",
        "@rollup/rollup-linux-arm-musleabihf": "4.69.3",
        "@rollup/rollup-linux-arm64-gnu": "4.69.3",
        "@rollup/rollup-linux-arm64-musl": "4.69.3",
        "@rollup/rollup-linux-loong64-gnu": "4.69.3",
        "@rollup/rollup-linux-loong64-musl": "4.69.3",
        "@rollup/rollup-linux-ppc64-gnu": "4.69.3",
        "@rollup/rollup-linux-ppc64-musl": "4.69.3",
        "@rollup/rollup-linux-riscv64-gnu": "4.69.3",
        "@rollup/rollup-linux-riscv64-musl": "4.69.3",
        "@rollup/rollup-linux-s390x-gnu": "4.69.3",
        "@rollup/rollup-linux-x64-gnu": "4.69.3",
        "@rollup/rollup-linux-x64-musl": "4.69.3",
        "@rollup/rollup-openbsd-x64": "4.69.3",
        "@rollup/rollup-openharmony-arm64": "4.69.3",
        "@rollup/rollup-win32-arm64-msvc": "4.69.3",
        "@rollup/rollup-win32-ia32-msvc": "4.69.3",
        "@rollup/rollup-win32-x64-gnu": "4.69.3",
        "@rollup/rollup-win32-x64-msvc": "4.69.3",
        "fsevents": "~2.3.2"
      }
    },
    "node_modules/scheduler": {
      "version": "0.27.0",
      "resolved": "https://registry.npmjs.org/scheduler/-/scheduler-0.27.0.tgz",
      "integrity": "sha512-eNv+WrVbKu1f3vbYJT/xtiF5syA5HPIMtf9IgY/nKg0sWqzAUEvqY/xm7OcZc/qafLx/iO9FgOmeSAp4v5ti/Q==",
      "license": "MIT"
    },
    "node_modules/source-map-js": {
      "version": "1.3.0",
      "resolved": "https://registry.npmjs.org/source-map-js/-/source-map-js-1.3.0.tgz",
      "integrity": "sha512-pdUVfIWcK0kCgK831ibqkZDcL7I9zljjOu0TQFnA+fiQ6y1CYqYB7RkTOHHO45FGMg5P/Mvk/+4ToQ7gAYAL5Q==",
      "dev": true,
      "license": "BSD-3-Clause",
      "engines": {
        "node": ">=6.0.0"
      }
    },
    "node_modules/tinyglobby": {
      "version": "0.2.17",
      "resolved": "https://registry.npmjs.org/tinyglobby/-/tinyglobby-0.2.17.tgz",
      "integrity": "sha512-wXR/dYpcqKmfWpEdZjiKJOwCNFndD0DMnrW/cYjVGttEkBfVgcLFHoNrlj47mjOVic9yyNu65alsgF4NQyTa2g==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "fdir": "^6.5.0",
        "picomatch": "^4.0.4"
      },
      "engines": {
        "node": ">=12.0.0"
      },
      "funding": {
        "url": "https://github.com/sponsors/SuperchupuDev"
      }
    },
    "node_modules/typescript": {
      "version": "5.9.3",
      "resolved": "https://registry.npmjs.org/typescript/-/typescript-5.9.3.tgz",
      "integrity": "sha512-jl1vZzPDinLr9eUt3J/t7V6FgNEw9QjvBPdysz9KfQDD41fQrC2Y4vKQdiaUpFT4bXlb1RHhLpp8wtm6M5TgSw==",
      "dev": true,
      "license": "Apache-2.0",
      "bin": {
        "tsc": "bin/tsc",
        "tsserver": "bin/tsserver"
      },
      "engines": {
        "node": ">=14.17"
      }
    },
    "node_modules/vite": {
      "version": "6.4.6",
      "resolved": "https://registry.npmjs.org/vite/-/vite-6.4.6.tgz",
      "integrity": "sha512-RtsraAwEG68idOA6iUOoIpOlcSKROnf815aIq9qHTSrDNpLoBrBa12suyfcEd8qn0xwOVQI1Yhm1GbmTjF600A==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "esbuild": "^0.25.0",
        "fdir": "^6.4.4",
        "picomatch": "^4.0.2",
        "postcss": "^8.5.3",
        "rollup": "^4.34.9",
        "tinyglobby": "^0.2.13"
      },
      "bin": {
        "vite": "bin/vite.js"
      },
      "engines": {
        "node": "^18.0.0 || ^20.0.0 || >=22.0.0"
      },
      "funding": {
        "url": "https://github.com/vitejs/vite?sponsor=1"
      },
      "optionalDependencies": {
        "fsevents": "~2.3.3"
      },
      "peerDependencies": {
        "@types/node": "^18.0.0 || ^20.0.0 || >=22.0.0",
        "jiti": ">=1.21.0",
        "less": "*",
        "lightningcss": "^1.21.0",
        "sass": "*",
        "sass-embedded": "*",
        "stylus": "*",
        "sugarss": "*",
        "terser": "^5.16.0",
        "tsx": "^4.8.1",
        "yaml": "^2.4.2"
      },
      "peerDependenciesMeta": {
        "@types/node": {
          "optional": true
        },
        "jiti": {
          "optional": true
        },
        "less": {
          "optional": true
        },
        "lightningcss": {
          "optional": true
        },
        "sass": {
          "optional": true
        },
        "sass-embedded": {
          "optional": true
        },
        "stylus": {
          "optional": true
        },
        "sugarss": {
          "optional": true
        },
        "terser": {
          "optional": true
        },
        "tsx": {
          "optional": true
        },
        "yaml": {
          "optional": true
        }
      }
    }
  }
}
```

## File: `playwright.config.mjs`
SHA-256: `28c27fe6cf6ddc97b72004f8a400b1af42aec86ef796c2603264224806a8aa68`

```javascript
import { defineConfig } from '@playwright/test';

const port = Number(process.env.PORT || 4173);
const baseURL = `http://127.0.0.1:${port}`;
const browserName = process.env.BROWSER ?? 'chromium';
if (!['chromium', 'firefox', 'webkit'].includes(browserName)) {
  throw new Error('BROWSER must be chromium, firefox, or webkit.');
}

export default defineConfig({
  testDir: './tests',
  snapshotDir: './reference',
  snapshotPathTemplate: '{snapshotDir}/{arg}{ext}',
  timeout: 75_000,
  expect: { timeout: 12_000 },
  workers: 1,
  reporter: 'line',
  use: { baseURL, browserName, colorScheme: 'light', locale: 'en-US', deviceScaleFactor: 1 },
  webServer: { command: `npm run preview -- --port ${port}`, url: baseURL, reuseExistingServer: false, env: { BOOKING_DB: ":memory:" } },
});
```

## File: `tsconfig.json`
SHA-256: `972b0bfbbc5f496e338c51f9c94ff576e7c16fac8173af906c60cdef8b4e2f27`

```json
{
  "compilerOptions": {
    "target": "ES2022", "lib": ["ES2022", "DOM"], "module": "ESNext",
    "moduleResolution": "Bundler", "jsx": "react-jsx", "strict": true, "noEmit": true,
    "skipLibCheck": true, "types": ["vite/client"]
  },
  "include": ["src"]
}
```

## File: `src/content.ts`
SHA-256: `09f23a5b36347781137cfb9c54d00acee76edbfe6b1c653451969ec9fa1db5e6`

```typescript
// Replace this sample identity and add a real email before publishing.
export const content = {
  "title": "ONE CLICK, END TO END",
  "index": "07",
  "role": "Full-Stack Developer",
  "headline": "One slot. Two browsers.",
  "name": "Avery Bell",
  "email": "",
  "resume": "",
  "description": "Follow a booking to the database and see what a second client reads from an older calendar.",
  "story": {
    "title": "Booking at the same time",
    "intro": "Follow a booking to the database and see what a second client reads from an older calendar.",
    "height": 340,
    "steps": [
      [
        "Read",
        "Both calendars show SLOT-1000 open at 10:00 UTC."
      ],
      [
        "Write",
        "A requests the slot. One unique booking row commits and A receives 201."
      ],
      [
        "Conflict",
        "B has an old view. The database rejects a second insert; the API returns 409."
      ],
      [
        "Refresh",
        "B refreshes, sees Booked, and never receives a confirmation."
      ]
    ]
  },
  "demo": [
    "Two-client booking",
    "Both panels fetch independently from a real local API backed by SQLite. Use a fresh database to replay the booking."
  ],
  "projects": [
    [
      "Shared Calendar",
      "Normalize availability at the API boundary.",
      "The client’s last read can become stale."
    ],
    [
      "Inventory Desk",
      "Enforce stock invariants where writes commit.",
      "The demo excludes distributed reservation expiring holds."
    ]
  ],
  "contactLine": "Get in touch."
};
```

## File: `src/main.tsx`
SHA-256: `a9213cbf3f24b56f85d125a56877dc5e50c7ea676570e98feb3ae93242ca7d73`

```tsx
import { createRoot } from 'react-dom/client';
import { useLayoutEffect, useRef, useState } from 'react';
import { content } from './content';
import { Art, Scene, Demo } from './role';
import './style.css';

function ScrollStory() {
  const wrapper = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  useLayoutEffect(() => {
    const motion = matchMedia('(min-width: 960px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)');
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!motion.matches || !wrapper.current || !stage.current) return;
      const rect = wrapper.current.getBoundingClientRect();
      const travel = rect.height - stage.current.getBoundingClientRect().height;
      setProgress(travel > 0 ? Math.max(0, Math.min(1, -rect.top / travel)) : 0);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('pageshow', schedule);
    motion.addEventListener('change', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('pageshow', schedule);
      motion.removeEventListener('change', schedule);
      cancelAnimationFrame(frame);
    };
  }, []);
  return <section id="case-study" className="story" aria-labelledby="story-title">
    <div className="shell section-intro">
      <p className="label">01 / The case study</p>
      <h2 id="story-title">{content.story.title}</h2>
      <p>{content.story.intro}</p>
      <a className="text-link" href="#story-notes">Read the steps ↓</a>
    </div>
    <div className="scroll-wrap" ref={wrapper} style={{ height: `${content.story.height}svh` }}>
      <div className="sticky" ref={stage} data-progress={progress.toFixed(4)} aria-hidden="true">
        <div className="shell stage">
          <div className="stage-top label"><span>{content.title} / LIVE PLATE</span><span>{Math.round(progress * 100).toString().padStart(2, '0')}%</span></div>
          <Scene p={progress} />
          <div className="progress"><i style={{ transform: `scaleX(${progress})` }} /></div>
        </div>
      </div>
    </div>
    <div id="story-notes" className="shell transcript" tabIndex={-1}>
      <p className="label">Field notes / {content.story.steps.length} frames</p>
      <ol>{content.story.steps.map(([title, text]) => <li key={title} data-fit><strong>{title}</strong><p>{text}</p></li>)}</ol>
    </div>
  </section>;
}

function Portfolio() {
  return <>
    <a href="#main" className="skip">Skip to content</a>
    <header className="shell masthead"><a href="#top" className="brand"><i /> {content.name}</a><nav aria-label="Primary"><a href="#work">Work</a><a href="#contact">Contact</a></nav></header>
    <main id="main" tabIndex={-1}>
      <section id="top" className="shell hero" aria-labelledby="headline">
        <div className="hero-copy">
          <p className="label"><b>{content.index} / 11</b> {content.role}</p>
          <h1 id="headline">{content.headline}</h1>
          <p className="lead">{content.description}</p>
          <div className="actions"><a href="#case-study" className="button primary">Explore the case <span aria-hidden="true">↘</span></a><a href="#work" className="text-link">View work</a></div>
        </div>
        <figure className="hero-art" aria-hidden="true"><Art /><figcaption className="label"><span>FIG. {content.index} / {content.title}</span><span>●</span></figcaption></figure>
      </section>
      <ScrollStory />
      <section id="demo" className="demo-section" aria-labelledby="demo-title"><div className="shell demo-layout">
        <div><p className="label">02 / Try it</p><h2 id="demo-title">{content.demo[0]}</h2><p>{content.demo[1]}</p></div>
        <div className="demo-panel"><Demo /></div>
      </div></section>
      <section id="work" className="shell work" aria-labelledby="work-title">
        <p className="label">03 / Project index</p><h2 id="work-title">Selected work</h2>
        <div className="projects">{content.projects.map(([title, detail, tradeoff], index) => <article key={title}>
          <p className="label">EXP. 0{index + 1} / Sample project</p><h3>{title}</h3><p>{detail}</p><p className="small">{tradeoff}</p>
        </article>)}</div>
      </section>
      <footer id="contact" className="contact"><div className="shell">
        <p className="label">04 / Contact</p><h2>{content.contactLine}</h2><p>{content.name} · {content.role}</p>
        {content.email ? <a className="button primary" href={`mailto:${content.email}`}>Email {content.name}</a> : <p className="small">Portfolio concept · Sample profile</p>}
        {content.resume && <a className="text-link" href={content.resume}>Résumé</a>}
        <a href="#top" className="text-link">Back to top ↑</a>
      </div></footer>
    </main>
  </>;
}

createRoot(document.getElementById('root')!).render(<Portfolio />);
```

## File: `src/kit.tsx`
SHA-256: `97b068ccae25d214ef51becfa7327e4b5fc2f178bf9823add98ed15b2a2a8940`

```tsx
import type { ReactNode } from 'react';

export const ramp = (p: number, from: number, to: number) => Math.max(0, Math.min(1, (p - from) / (to - from)));
export const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export function Artboard({ children }: { children: ReactNode }) {
  return <svg className="artboard" viewBox="0 0 480 390" role="presentation">
    <path className="hairline" strokeDasharray="2 5" d="M24 70H456M24 195H456M24 320H456M65 28V360M240 28V360M415 28V360" />
    <path className="hairline" d="M24 37h26m-13-13v26m393-13h26m-13-13v26M24 353h26m-13-13v26m393-13h26m-13-13v26" />
    {children}
  </svg>;
}

export function Caption({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return <aside className="caption" data-fit><p className="label">{label}</p><h3>{title}</h3><div>{children}</div></aside>;
}

export function Options<T extends string>({ label, values, value, onChange }: {
  label: string; values: readonly T[]; value: T; onChange: (next: T) => void;
}) {
  return <fieldset className="options"><legend>{label}</legend>{values.map(option => <label key={option}>
    <input type="radio" name={label} checked={option === value} onChange={() => onChange(option)} /> {option}
  </label>)}</fieldset>;
}

export function Stats({ values }: { values: ReadonlyArray<readonly [string, number | string]> }) {
  return <dl className="stats">{values.map(([label, value]) => <div key={label} data-fit><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
```

## File: `src/role.tsx`
SHA-256: `6960ca8a7490d79f03739e23efcd039fe62cc26b32fe7fdc89ffb08a0a3a1bab`

```tsx
import { useEffect, useId, useState, type CSSProperties } from 'react';
import { Artboard, Caption, ramp } from './kit';

const slot = { id: 'SLOT-1000', time: '10:00 UTC' } as const;
const amber = '#95530E';
const conflictMessage = 'This time was just booked. Refresh to see availability.';

export function Art() {
  return <Artboard>
    <rect className="sheet" x="42" y="49" width="396" height="284"/>
    <path className="hairline" d="M42 94h396M42 126h396M42 204h396M42 282h396M122 94v188m79-188v188m78-188v188m79-188v188"/>
    <text x="61" y="78">SHARED CALENDAR</text>
    <text x="416" y="78" textAnchor="end">UTC</text>
    <g textAnchor="middle">
      <text x="82" y="116">MON</text><text x="160" y="116">TUE</text><text x="240" y="116">WED</text>
      <text x="318" y="116">THU</text><text x="397" y="116">FRI</text>
    </g>
    <rect x="95" y="151" width="312" height="128" fill="var(--ink)" opacity=".17"/>
    <rect className="fill" x="84" y="140" width="312" height="128"/>
    <text className="reverse" x="105" y="171">WORKSHOP / {slot.id}</text>
    <text className="reverse big" x="105" y="222">{slot.time}</text>
    <circle cx="108" cy="245" r="4" fill="var(--paper)"/>
    <text className="reverse" x="122" y="250">OPEN · 01 SEAT</text>
    <path className="mark" d="M67 300h16m-8 8v-16"/>
    <text x="94" y="307">TWO READS / ONE WRITE</text>
    <path d="M277 348h125l18-16" stroke={amber} strokeWidth="2" strokeDasharray="5 4" fill="none"/>
    <circle cx="422" cy="331" r="4" fill={amber}/>
  </Artboard>;
}

const traceSteps = [
  { at: 0, api: '200 · Separate reads', title: 'Two clients read the same slot', detail: 'Each calendar holds its own GET result. “Open” is a snapshot, not a reservation.' },
  { at: .22, api: 'POST · Browser A', title: 'A requests the slot', detail: 'The UI marks A pending. The API validates the slot ID before attempting an insert.' },
  { at: .44, api: 'Insert committed', title: 'One row commits', detail: 'The atomic insert satisfies the unique slot constraint. The response is still on its way back.' },
  { at: .52, api: '201 · Created', title: 'A receives 201', detail: 'A shows Confirmed only after the API acknowledges its booking. B still shows its earlier read.' },
  { at: .63, api: 'POST · Browser B', title: 'B books from an older view', detail: 'B submits the same slot ID. The server asks SQLite to insert; the old read cannot authorize a second write.' },
  { at: .73, api: '409 · Conflict', title: 'B receives 409', detail: conflictMessage },
  { at: .86, api: '200 · Refetched', title: 'B checks again', detail: 'A fresh GET says Booked. One row remains, and B never receives a confirmation.' },
];

function TracePacket({ p }: { p: number }) {
  const writeA = p >= .22 && p < .44;
  const replyA = p >= .44 && p < .52;
  const writeB = p >= .63 && p < .73;
  const lineA = 'M30 45H642';
  const lineB = 'M30 76H642';

  return <svg className="diagram" viewBox="0 0 672 108" role="presentation">
    <defs>
      <marker id="booking-arrow-a" viewBox="0 0 10 10" markerWidth="5" markerHeight="5" refX="5" refY="5" orient="auto-start-reverse">
        <path className="fill" d="M0 0 10 5 0 10Z"/>
      </marker>
      <marker id="booking-arrow-b" viewBox="0 0 10 10" markerWidth="5" markerHeight="5" refX="5" refY="5" orient="auto-start-reverse">
        <path fill={amber} d="M0 0 10 5 0 10Z"/>
      </marker>
    </defs>
    <text x="17" y="20">01 CLIENT</text><text x="336" y="20" textAnchor="middle">02 API</text>
    <text x="654" y="20" textAnchor="end">03 DATABASE</text>
    <path className="hairline" strokeDasharray="2 4" d="M30 28V88m306-60v60m306-60v60"/>
    <path className="hairline" d={lineA}/><path className="hairline" d={lineB}/>
    {p >= .22 && <path className="series" d={p < .44 ? lineA : 'M642 45H30'} markerEnd={p < .44 ? undefined : 'url(#booking-arrow-a)'}/>}
    {p >= .63 && <path d={p < .73 ? lineB : 'M642 76H30'} fill="none" stroke={amber} strokeWidth="3" strokeDasharray="7 6" markerEnd={p < .73 ? undefined : 'url(#booking-arrow-b)'}/>}
    <text x="48" y="41">A</text><text x="48" y="72">B</text>
    {[30, 336, 642].map(x => <g key={x}><circle className="sheet" cx={x} cy="45" r="4"/><circle className="sheet" cx={x} cy="76" r="4"/></g>)}
    {writeA && <rect className="fill" x={24 + 612 * ramp(p, .22, .44)} y="39" width="12" height="12"/>}
    {replyA && <rect className="fill" x={636 - 612 * ramp(p, .44, .52)} y="39" width="12" height="12"/>}
    {writeB && <rect fill={amber} x={24 + 612 * ramp(p, .63, .73)} y="70" width="12" height="12"/>}
    {p >= .73 && <path d="m637 71 10 10m0-10-10 10" fill="none" stroke={amber} strokeWidth="2"/>}
    <text x="17" y="103">PACKET TRACE</text><text x="654" y="103" textAnchor="end">SLOT-1000</text>
  </svg>;
}

export function Scene({ p }: { p: number }) {
  const nextIndex = traceSteps.findIndex(({ at }) => p < at);
  const index = nextIndex === -1 ? traceSteps.length - 1 : nextIndex - 1;
  const step = traceSteps[index];
  const a = p >= .52 ? 'Confirmed' : p >= .22 ? 'Pending' : 'Open';
  const b = p >= .86 ? 'Booked' : p >= .73 ? 'Conflict' : p >= .63 ? 'Pending' : 'Open';
  const committed = p >= .44;
  return <div className="plate" style={{ '--signal': amber } as CSSProperties}>
    <div className="sheet-ui" style={{ gap: '1rem' }} data-fit>
      <div className="row"><span className="label">Workshop / Booking trace</span><b>{slot.time}</b></div>
      <div className="split" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
        <div className="sheet-ui" data-fit>
          <p className="label">01 / Calendar UI</p>
          <div className="row"><span>Browser A</span><b className="stamp" data-trace-a>{a}</b></div>
          <div className="row"><span>Browser B</span><b className={`stamp${b === 'Conflict' ? ' warn' : ''}`} data-trace-b>{b}</b></div>
        </div>
        <div className="sheet-ui" data-fit>
          <p className="label">02 / API + SQLite</p>
          <div className="row"><span>HTTP</span><b className={p >= .73 && p < .86 ? 'stamp warn' : 'stamp'} data-trace-api>{step.api}</b></div>
          <div className="row"><span>Database</span><b className="stamp" data-trace-db>{committed ? '1 committed row' : '0 rows'}</b></div>
        </div>
      </div>
      <TracePacket p={p}/>
    </div>
    <Caption label={`Fixed replay / Frame ${String(index + 1).padStart(2, '0')}`} title={step.title}>{step.detail}</Caption>
  </div>;
}

type SlotStatus = 'Loading' | 'Open' | 'Pending' | 'Booked' | 'Conflict' | 'Unavailable' | 'Confirmed';

async function readAvailability(signal?: AbortSignal): Promise<'Open' | 'Booked'> {
  const response = await fetch('/api/slots', { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('Availability request failed.');
  const data = await response.json();
  const current = data.slots?.find((entry: { id: string }) => entry.id === slot.id);
  if (typeof current?.available !== 'boolean') throw new Error('Missing availability.');
  return current.available ? 'Open' : 'Booked';
}

function BrowserPanel({ name }: { name: string }) {
  const headingId = useId();
  const statusId = useId();
  const [status, setStatus] = useState<SlotStatus>('Loading');
  useEffect(() => {
    const controller = new AbortController();
    readAvailability(controller.signal).then(setStatus).catch(() => {
      if (!controller.signal.aborted) setStatus('Unavailable');
    });
    return () => controller.abort();
  }, []);

  async function book() {
    setStatus('Pending');
    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slotId: slot.id }),
      });
      if (response.status === 409) {
        setStatus('Conflict');
        return;
      }
      if (response.status !== 201) throw new Error('Booking was not confirmed.');
      const data = await response.json();
      if (typeof data.bookingId !== 'string' || !data.bookingId) throw new Error('Missing booking ID.');
      setStatus('Confirmed');
    } catch {
      setStatus('Unavailable');
    }
  }

  async function refresh() {
    setStatus('Loading');
    try {
      setStatus(await readAvailability());
    } catch {
      setStatus('Unavailable');
    }
  }

  const canBook = status === 'Open';
  const needsRefresh = status === 'Conflict' || status === 'Unavailable';
  return <section className="sheet-ui" aria-labelledby={headingId} data-fit>
    <h3 id={headingId}>{name}</h3>
    <div className="row" data-booking-calendar data-fit><strong>{slot.time}</strong><span className="small">{slot.id}</span></div>
    <div role="status" aria-labelledby={statusId} style={{ '--signal': amber } as CSSProperties} data-fit>
      <p><span id={statusId} className="label">{name} status</span>{' '}
        <strong className={`stamp${needsRefresh ? ' warn' : ''}`} data-booking-status>{status}</strong></p>
      {status === 'Conflict' && <p data-booking-error>{conflictMessage}</p>}
      {status === 'Unavailable' && <p data-booking-error>Couldn’t verify the booking status. Refresh availability to check the slot.</p>}
    </div>
    {(canBook || needsRefresh || status === 'Pending' || status === 'Loading') &&
      <button className={canBook ? 'primary' : undefined} type="button" aria-disabled={!canBook && !needsRefresh}
        onClick={() => { if (canBook) void book(); else if (needsRefresh) void refresh(); }}>
        {canBook ? `Book ${slot.time}` : status === 'Pending' ? 'Booking…' : status === 'Loading' ? 'Checking availability…' : 'Refresh availability'}
      </button>}
    {canBook && <button type="button" onClick={refresh}>Refresh availability</button>}
  </section>;
}

export function Demo() {
  return <>
    <p className="label">Portfolio demo / One workshop seat</p>
    <div className="split" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,15rem),1fr))' }}>
      <BrowserPanel name="Browser A"/>
      <BrowserPanel name="Browser B"/>
    </div>
  </>;
}
```

## File: `src/style.css`
SHA-256: `27f24702355d7772e8abcb0593edee5f2ca09fb4dee542c4a105faf79faea48c`

```css
:root{font-family:Arial,Helvetica,sans-serif;color:var(--ink);background:var(--paper);line-height:1.5;font-synthesis:none;--rule:color-mix(in srgb,var(--ink) 24%,var(--paper));--muted:color-mix(in srgb,var(--ink) 76%,var(--paper));--board:color-mix(in srgb,var(--accent) 8%,var(--paper));--display:Georgia,serif}
*,*::before,*::after{box-sizing:border-box}
body{margin:0}
a{color:inherit;text-underline-offset:.25em}
button,input,textarea{font:inherit;color:inherit}
button,a,label{-webkit-tap-highlight-color:transparent}
:focus-visible{outline:3px solid var(--accent);outline-offset:4px}
h1,h2,h3,p,figure,dl,dd{margin:0}
h1,h2,h3{line-height:1.02;overflow-wrap:break-word}
h1,h2{font-family:var(--display);font-weight:var(--display-weight,500);letter-spacing:-.055em}
h1{font-size:clamp(2.75rem,7vw,6.8rem);max-width:11ch}
h2{font-size:clamp(2.375rem,5.2vw,5rem);max-width:18ch}
h3{font-size:clamp(1.35rem,2.5vw,2.2rem);letter-spacing:-.035em}
p,code,td,dd{overflow-wrap:anywhere}
.shell{width:min(calc(100% - 2 * clamp(1rem,5vw,5rem)),1280px);margin-inline:auto}
.label,.small,legend,.stat-label{font:600 .73rem/1.45 ui-monospace,'DejaVu Sans Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.label b{background:var(--ink);color:var(--paper);padding:.3em .5em;margin-right:.7em}
.small{letter-spacing:.023em;text-transform:none}
.skip{position:fixed;top:12px;left:12px;z-index:3;background:var(--paper);padding:10px;transform:translateY(-150%)}
.skip:focus{transform:none}
.masthead,.stage-top{display:flex;align-items:center;justify-content:space-between;gap:1rem;border-bottom:1px solid var(--rule)}
.masthead{min-height:64px;flex-wrap:wrap;padding-block:.75rem;font-size:.875rem}
.brand{font-weight:700;text-decoration:none}
.brand i{display:inline-block;width:.65em;height:.65em;margin-right:.45em;background:var(--accent);transform:rotate(45deg)}
nav,.actions{display:flex;align-items:center;gap:clamp(.8rem,2.5vw,1.75rem);flex-wrap:wrap}
.hero{display:grid;align-items:center;gap:clamp(1.75rem,5vw,5rem);min-height:calc(100svh - 64px);padding-block:clamp(2.75rem,7vh,7rem)}
.hero-copy,.demo-layout>div:first-child,.section-intro,.contact .shell{display:grid;justify-items:start;gap:1.15rem;min-width:0}
.lead,.section-intro>p:not(.label),.demo-layout>div:first-child>p:not(.label){max-width:46ch;font-size:clamp(1rem,1.55vw,1.18rem);color:var(--muted)}
.hero-art{min-width:0;background:var(--board);border:1px solid var(--rule)}
.hero-art figcaption{display:flex;justify-content:space-between;gap:.7rem;border-top:1px solid var(--rule);padding:.75rem 1rem}
.button,button{display:inline-flex;align-items:center;justify-content:center;gap:.7em;border:1px solid var(--rule);border-radius:0;background:var(--paper);padding:.68em .95em;text-decoration:none;font-weight:700;cursor:pointer;min-height:44px;text-align:left}
button:disabled{opacity:.65;cursor:default}
.primary{background:var(--ink);border-color:var(--ink);color:var(--paper)}
.text-link{font-size:.89rem;font-weight:700}
.artboard{display:block;width:100%;height:auto;color:var(--ink)}
.artboard text,.diagram text{fill:var(--ink);font:700 14px ui-monospace,monospace;letter-spacing:.05em}
.artboard .big{font-size:45px;letter-spacing:-.06em}
.artboard .huge{font-size:79px;letter-spacing:-.08em}
.artboard .hairline,.diagram .hairline{fill:none;stroke:var(--rule)}
.artboard .sheet,.diagram .sheet{fill:var(--paper);stroke:var(--ink)}
.artboard .mark,.diagram .mark{fill:none;stroke:var(--accent);stroke-width:3}
.artboard .fill,.diagram .fill{fill:var(--accent)}
.artboard .reverse{fill:var(--paper)}
.story,.demo-section,.contact{border-block-start:1px solid var(--rule)}
.section-intro,.demo-section,.work,.contact{padding-block:clamp(3.2rem,8vw,8rem)}
.scroll-wrap{display:none}
.sticky{position:sticky;top:0;height:100svh;background:var(--board)}
.stage{
  height:100%;
  display:grid;
  grid-template-rows:auto minmax(0,1fr) auto;
  gap:clamp(.8rem,2vh,1.8rem);
  padding-block:clamp(1rem,4vh,3.5rem);
}
.stage-top{padding-bottom:.6rem}
.plate{align-self:stretch;display:grid;grid-template-columns:minmax(0,2.2fr) minmax(0,1fr);gap:clamp(1rem,3.3vw,3rem);align-items:center;min-height:0}
.plate>*{min-width:0}
.progress{height:2px;background:var(--rule)}
.progress i{display:block;height:100%;background:var(--accent);transform-origin:left}
.caption{border-left:2px solid var(--accent);padding-left:clamp(1rem,2vw,2rem);display:grid;gap:.8rem}
.caption ul{padding-left:1rem;margin:.5rem 0}
.transcript{padding-block:clamp(2.5rem,5vw,5rem)}
.transcript ol{list-style:decimal-leading-zero;padding-left:2rem;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,215px),1fr));gap:1.3rem 2rem;margin-bottom:0}
.transcript li{padding-top:.7rem;border-top:1px solid var(--rule)}
.transcript li p{font-size:.93rem;color:var(--muted);margin-top:.3rem}
.demo-section{background:var(--board)}
.demo-layout,.projects{display:grid;gap:1.65rem}
.demo-panel,.sheet-ui{min-width:0;border:1px solid var(--rule);background:var(--paper);padding:clamp(.8rem,2.5vw,2rem)}
.demo-panel{display:grid;align-content:start;gap:1rem}
.demo-panel>div,.demo-panel>form,.sheet-ui{display:grid;gap:.65rem;align-content:start}
.demo-panel h3{font-size:1.35rem}
.split{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,198px),1fr));gap:.7rem}
.split>.sheet-ui{padding:clamp(.65rem,1.4vw,1.25rem)}
.options{margin:0;padding:.55rem .65rem .65rem;display:flex;flex-wrap:wrap;gap:.25rem .8rem;min-width:0;border:1px solid var(--rule)}
.options label{min-height:32px;display:inline-flex;align-items:center;gap:.35rem;line-height:1.2}
input[type=radio],input[type=range]{accent-color:var(--accent)}
input[type=text],input[type=search],textarea{width:100%;min-width:0;border:1px solid var(--rule);background:var(--board);padding:.55rem .7rem;min-height:44px;border-radius:0}
textarea{resize:vertical}
input[type=range]{width:100%}
.plain-list{list-style:none;padding:0;margin:0;display:grid;gap:.2rem}
.plain-list>li,.row{border-block-end:1px solid var(--rule);padding:.45rem .25rem;min-width:0;overflow-wrap:anywhere}
.row{display:flex;justify-content:space-between;gap:.45rem;align-items:center;flex-wrap:wrap}
.plain-list .hot,.hot{outline:1px solid var(--accent);background:var(--board)}
.stamp{border:1px solid currentColor;color:var(--accent);font:700 .75rem/1.3 ui-monospace,monospace;letter-spacing:.075em;display:inline-block;padding:.3em .55em;max-width:100%;overflow-wrap:anywhere}
.stamp.warn{color:var(--signal,var(--accent))}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,90px),1fr));gap:.55rem}
.stats>div{border-top:1px solid var(--rule);min-width:0;padding:.35rem .15rem}
.stats dt{font-size:.74rem;color:var(--muted);overflow-wrap:anywhere}
.stats dd{font:700 clamp(1rem,2vw,1.6rem)/1.2 ui-monospace,monospace}
.diagram{display:block;width:100%;max-height:56vh}
.diagram .series{fill:none;stroke:var(--accent);stroke-width:3}
.diagram .signal{stroke:var(--signal,var(--accent))}
.diagram .point{fill:var(--paper);stroke:var(--accent);stroke-width:2}
.diagram .point.signal{stroke:var(--signal,var(--accent))}
details{border-bottom:1px solid var(--rule);padding:.55rem 0}
summary{cursor:pointer;font-weight:700}
details p{padding:.5rem 0}
.projects{margin-top:1.6rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr))}
.projects article{display:grid;gap:.65rem;padding:1.2rem 0;border-top:1px solid var(--rule)}
@media(min-width:760px){.hero{grid-template-columns:minmax(0,1.06fr) minmax(0,1fr)}.demo-layout{grid-template-columns:minmax(0,.85fr) minmax(0,1.4fr);gap:clamp(2rem,6vw,6rem)}}
@media(min-width:960px) and (min-height:680px) and (prefers-reduced-motion:no-preference){.scroll-wrap{display:block}}
@media(max-width:759px){.hero{min-height:0}.hero-art{max-width:500px}.caption{padding-left:.7rem}}

:root {
  --paper: #F6F3ED;
  --ink: #252033;
  --accent: #086D60;
  --signal: #A23E2A;
  --display: Arial, Helvetica, sans-serif;
  --display-weight: 700;
}
```

## File: `tests/portfolio.spec.mjs`
SHA-256: `c7b6e72097cc8d79cd7b748b2ca87936d5f184a6d01b421ef376db253ac68cb4`

```javascript
import { expect, test } from '@playwright/test';
import { frames, heroFrame, demo, mobileState } from './behavior.mjs';

const viewports = [[320, 568], [390, 844], [768, 1024], [1440, 900], [844, 390], [960, 680]];
const settle = page => page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all(Array.from(document.images, image => image.decode()));
  for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
});

async function seek(page, p) {
  await page.locator('.scroll-wrap').evaluate((wrapper, progress) => {
    const rect = wrapper.getBoundingClientRect();
    scrollTo(0, rect.top + scrollY + progress * (rect.height - wrapper.firstElementChild.getBoundingClientRect().height));
  }, p);
  await expect.poll(async () => Math.abs(Number(await page.locator('.sticky').getAttribute('data-progress')) - p)).toBeLessThan(.002);
  await settle(page);
}

async function checkBounds(page) {
  const problems = await page.evaluate(() => {
    const errors = [];
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > width + 1) errors.push('document overflow');
    const items = document.querySelectorAll('h1,h2,h3,a:not(.skip),button,input,textarea,summary,legend,[data-fit]');
    for (const item of items) {
      if (!item.getClientRects().length || getComputedStyle(item).visibility !== 'visible') continue;
      const box = item.getBoundingClientRect();
      if (box.left < -1 || box.right > width + 1 || (item.clientWidth > 0 && item.scrollWidth > item.clientWidth + 1)) {
        errors.push(item.textContent?.trim().slice(0, 80) || item.outerHTML.slice(0, 80));
      }
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!node.textContent?.trim() || !parent || !parent.getClientRects().length || parent.closest('svg,script,style,.skip') || getComputedStyle(parent).visibility !== 'visible') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const plate = parent.closest('.sticky')?.getBoundingClientRect();
      let left = 0;
      let right = width;
      for (let ancestor = parent; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
        const css = getComputedStyle(ancestor);
        if (css.overflowX === 'visible' || css.display === 'inline' || !ancestor.clientWidth) continue;
        const box = ancestor.getBoundingClientRect();
        const paddingLeft = box.left + ancestor.clientLeft;
        left = Math.max(left, paddingLeft);
        right = Math.min(right, paddingLeft + ancestor.clientWidth);
      }
      for (const rect of range.getClientRects()) {
        if (rect.left < left - 1 || rect.right > right + 1 || (plate && (rect.top < plate.top - 1 || rect.bottom > plate.bottom + 1))) {
          errors.push(node.textContent.trim().slice(0, 80));
        }
      }
    }
    return errors;
  });
  expect(problems).toEqual([]);
}

test('viewport, reflow, navigation and motion checks', async ({ page }) => {
  const errors = [];
  const thirdParty = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1:')) thirdParty.push(request.url()); });
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await settle(page);
    await expect(page.locator('h1')).toBeVisible();
    const stage = page.locator('.sticky');
    if (width >= 960 && height >= 680) {
      await expect(stage).toBeVisible();
      await seek(page, heroFrame);
    } else await expect(stage).toBeHidden();
    await checkBounds(page);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('.sticky')).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('.sticky')).toBeHidden();
  await checkBounds(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.sticky')).toBeHidden();
  await expect(page.locator('#story-notes li').first()).toBeVisible();
  await page.getByRole('link', { name: 'View work' }).click();
  await expect(page).toHaveURL(/#work$/);
  await page.goto('/#demo');
  await expect(page.locator('#demo-title')).toBeInViewport();
  expect(errors).toEqual([]);
  expect(thirdParty).toEqual([]);
});

test('forward/reverse frames and desktop snapshots', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await settle(page);
  if (browserName === 'chromium') {
    await expect(page).toHaveScreenshot('1440x900-hero.png', { maxDiffPixelRatio: .002 });
  }
  for (const [p, selector, text] of [...frames, frames[0]]) {
    await seek(page, p);
    await expect(page.locator(selector)).toBeVisible();
    await expect(page.locator(selector)).toContainText(text);
    await checkBounds(page);
  }
  await seek(page, heroFrame);
  if (browserName === 'chromium') {
    await expect(page).toHaveScreenshot('1440x900-scene.png', { maxDiffPixelRatio: .002 });
  }
});

test('mobile demo snapshot and narrow interaction bounds', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#demo');
  await mobileState(page);
  await page.locator('#demo-title').evaluate(heading => heading.closest('section').scrollIntoView());
  await settle(page);
  if (browserName === 'chromium') {
    await expect(page).toHaveScreenshot('390x844-demo.png', { maxDiffPixelRatio: .002 });
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await checkBounds(page);
});

test('role-specific demo behavior', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#demo');
  await demo(page, request);
  await checkBounds(page);
});
```

## File: `tests/behavior.mjs`
SHA-256: `c6560ea5257cdd6ae2d3397db532ccd6823f0181e25b3a0e1eb18deba55611a3`

```javascript
import { expect } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startBookingServer } from '../server.mjs';

export const frames = [
  [.10, '.sticky [data-trace-a]', 'Open'],
  [.28, '.sticky [data-trace-a]', 'Pending'],
  [.47, '.sticky [data-trace-db]', '1 committed row'],
  [.56, '.sticky [data-trace-a]', 'Confirmed'],
  [.67, '.sticky [data-trace-b]', 'Pending'],
  [.77, '.sticky [data-trace-api]', '409 · Conflict'],
  [.93, '.sticky [data-trace-b]', 'Booked'],
  [.77, '.sticky [data-trace-b]', 'Conflict'],
  [.56, '.sticky [data-trace-b]', 'Open'],
  [.28, '.sticky [data-trace-db]', '0 rows'],
];
export const heroFrame = .93;

const conflict = 'This time was just booked. Refresh to see availability.';

export async function withIsolatedBookingServer(run) {
  const directory = await mkdtemp(join(tmpdir(), 'scrolltide-booking-'));
  const database = join(directory, 'test.sqlite');
  let server;
  try {
    server = await startBookingServer({ mode: 'preview', port: 0, database });
    return await run(server.url, database);
  } finally {
    try {
      await server?.close();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
}

async function showConflict(page, url, { keyboard = false } = {}) {
  const reads = [];
  const onRead = response => {
    if (response.url() === `${url}/api/slots` && response.ok()) reads.push(response);
  };
  page.on('response', onRead);
  const a = page.getByRole('region', { name: 'Browser A' });
  const b = page.getByRole('region', { name: 'Browser B' });
  const status = panel => panel.locator('[data-booking-status]');
  try {
    await page.goto(`${url}/#demo`);
    await expect(status(a)).toHaveText('Open');
    await expect(status(b)).toHaveText('Open');
    expect(reads).toHaveLength(2);
  } finally {
    page.off('response', onRead);
  }

  const bookA = a.getByRole('button', { name: 'Book 10:00 UTC' });
  const bookB = b.getByRole('button', { name: 'Book 10:00 UTC' });
  const created = page.waitForResponse(response => response.url() === `${url}/api/bookings` && response.status() === 201);
  if (keyboard) {
    await bookA.focus();
    await expect(bookA).toBeFocused();
    await expect(bookA).toHaveCSS('outline-style', 'solid');
    await bookA.press('Enter');
  } else {
    await bookA.click();
  }
  await created;
  await expect(status(a)).toHaveText('Confirmed');
  await expect(status(b)).toHaveText('Open');

  const rejected = page.waitForResponse(response => response.url() === `${url}/api/bookings` && response.status() === 409);
  await bookB.click();
  await rejected;
  await expect(status(b)).toHaveText('Conflict');
  await expect(b.getByRole('status', { name: 'Browser B status' })).toContainText(conflict);
  await expect(b.getByText('Confirmed', { exact: true })).toHaveCount(0);
  return { a, b, status };
}

export async function demo(page) {
  await withIsolatedBookingServer(async url => {
    const { a, b, status } = await showConflict(page, url, { keyboard: true });
    await page.setViewportSize({ width: 320, height: 568 });
    const narrowItems = page.locator('#demo [data-booking-calendar], #demo [data-booking-error]');
    await expect(narrowItems).toHaveCount(3);
    for (const item of await narrowItems.all()) {
      expect(await item.evaluate(element => {
        const { left, right } = element.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(element);
        const width = document.documentElement.clientWidth;
        return left >= 0 && right <= width && [...range.getClientRects()].every(rect => rect.left >= 0 && rect.right <= width);
      })).toBe(true);
    }
    const refresh = b.getByRole('button', { name: 'Refresh availability' });
    await refresh.focus();
    await refresh.press('Enter');
    await expect(status(b)).toHaveText('Booked');
    await expect(status(a)).toHaveText('Confirmed');
    await expect(b.locator('[data-booking-error]')).toHaveCount(0);

    await page.reload();
    await expect(status(a)).toHaveText('Booked');
    await expect(status(b)).toHaveText('Booked');
    await expect(page.getByRole('button', { name: 'Book 10:00 UTC' })).toHaveCount(0);
  });
}

// Leave the conflict rendered for the generic screenshot; the database can be closed once the response arrives.
export async function mobileState(page) {
  await withIsolatedBookingServer(url => showConflict(page, url));
}
```

## File: `server.mjs`
SHA-256: `627747284bd1afd99f2af4451681bf82bf2d34509e5329aaf191a7717cf4ff6f`

```javascript
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer, preview } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const slotId = 'SLOT-1000';
const conflict = 'This time was just booked. Refresh to see availability.';
const defaultDatabase = join(process.env.XDG_STATE_HOME || join(homedir(), '.local', 'state'), 'scrolltide-full-stack', 'bookings.sqlite');

function json(response, status, value) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(value));
}

async function readBooking(request) {
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    request.resume();
    return null;
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 1024) {
      request.resume();
      return null;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

export async function startBookingServer({ mode = 'preview', port = mode === 'dev' ? 5173 : 4173, database = process.env.BOOKING_DB || defaultDatabase } = {}) {
  if (mode !== 'dev' && mode !== 'preview') throw new Error('Use dev or preview.');
  if (mode === 'preview' && !existsSync(join(root, 'dist', 'index.html'))) throw new Error('Run npm run build before preview.');
  if (database !== ':memory:') mkdirSync(dirname(database), { recursive: true });
  const db = new DatabaseSync(database, { timeout: 5000 });
  let vite;

  try {
    db.exec(`CREATE TABLE IF NOT EXISTS bookings (
      booking_id TEXT NOT NULL PRIMARY KEY,
      slot_id TEXT NOT NULL UNIQUE CHECK (slot_id = 'SLOT-1000')
    ) STRICT`);
    const find = db.prepare('SELECT 1 FROM bookings WHERE slot_id = ?');
    // A single atomic statement handles the slot constraint; unrelated SQL errors still throw.
    const reserve = db.prepare(`INSERT INTO bookings (booking_id, slot_id) VALUES (?, ?)
      ON CONFLICT (slot_id) DO NOTHING RETURNING booking_id`);

    async function api(request, response, next) {
      const path = request.url?.split('?')[0];
      if (path !== '/api' && !path?.startsWith('/api/')) return next();

      try {
        if (path === '/api/slots' && request.method === 'GET') {
          return json(response, 200, { slots: [{ id: slotId, time: '10:00 UTC', available: !find.get(slotId) }] });
        }
        if (path === '/api/bookings' && request.method === 'POST') {
          const body = await readBooking(request);
          if (!body || typeof body !== 'object' || Object.keys(body).length !== 1 || body.slotId !== slotId) {
            return json(response, 400, { message: 'Provide the slot ID SLOT-1000.' });
          }
          const booking = reserve.get(randomUUID(), slotId);
          return booking
            ? json(response, 201, { bookingId: booking.booking_id })
            : json(response, 409, { message: conflict });
        }
        if (path === '/api/slots' || path === '/api/bookings') {
          response.setHeader('Allow', path === '/api/slots' ? 'GET' : 'POST');
          return json(response, 405, { message: 'Method not allowed.' });
        }
        return json(response, 404, { message: 'API route not found.' });
      } catch (error) {
        if (response.destroyed) return;
        console.error('Booking request failed:', error);
        return json(response, 500, { message: 'The booking service is unavailable.' });
      }
    }

    const network = { host: '127.0.0.1', port, strictPort: true, cors: false };
    const config = {
      root,
      configFile: false,
      plugins: [{
        name: 'booking-api',
        configureServer(server) { server.middlewares.use(api); },
        configurePreviewServer(server) { server.middlewares.use(api); },
      }],
    };
    if (mode === 'dev') {
      vite = await createServer({ ...config, server: {
        ...network,
        fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/*.sqlite', '**/*.sqlite-*', database] },
      } });
      await vite.listen();
    } else {
      vite = await preview({ ...config, preview: network });
    }
    vite.httpServer.once('close', () => db.close());
    const address = vite.httpServer.address();
    return { url: `http://127.0.0.1:${address.port}`, close: () => vite.close() };
  } catch (error) {
    await vite?.close();
    db.close();
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values, positionals } = parseArgs({
    options: { port: { type: 'string' } },
    allowPositionals: true,
  });
  const [mode = 'preview'] = positionals;
  const port = values.port === undefined ? undefined : Number(values.port);
  if (positionals.length > 1 || (port !== undefined && (!Number.isInteger(port) || port < 0 || port > 65535))) {
    throw new Error('Usage: node server.mjs [dev|preview] [--port NUMBER]');
  }
  const server = await startBookingServer({ mode, port });
  console.log(`Booking ${mode}: ${server.url}`);
}
```

## File: `tests/api.spec.mjs`
SHA-256: `64a681b5bfbbd5b535bfafaf50e20d8ed1eeb1c482dc9220e5573f9a8f4f6789`

```javascript
import { expect, test } from '@playwright/test';
import { DatabaseSync } from 'node:sqlite';
import { withIsolatedBookingServer } from './behavior.mjs';

const slot = { id: 'SLOT-1000', time: '10:00 UTC' };

test('concurrent booking requests produce one booking and one slot conflict', async ({ request }) => {
  await withIsolatedBookingServer(async (url, database) => {
    const before = await request.get(`${url}/api/slots`);
    expect(await before.json()).toEqual({ slots: [{ ...slot, available: true }] });

    const post = () => request.post(`${url}/api/bookings`, { data: { slotId: slot.id } });
    const results = await Promise.all([post(), post()]);
    const ordered = results.sort((a, b) => a.status() - b.status());
    expect(ordered.map(response => response.status())).toEqual([201, 409]);
    const { bookingId } = await ordered[0].json();
    expect(bookingId).toMatch(/^[\da-f-]{36}$/);
    expect(await ordered[1].json()).toEqual({ message: 'This time was just booked. Refresh to see availability.' });

    const reader = new DatabaseSync(database, { readOnly: true });
    try {
      expect(reader.prepare('SELECT booking_id, slot_id FROM bookings').all()).toEqual([{ booking_id: bookingId, slot_id: slot.id }]);
    } finally {
      reader.close();
    }
    const after = await request.get(`${url}/api/slots`);
    expect(await after.json()).toEqual({ slots: [{ ...slot, available: false }] });
  });
});

test('malformed and unknown booking requests do not change availability', async ({ request }) => {
  await withIsolatedBookingServer(async url => {
    const bookings = `${url}/api/bookings`;
    const malformed = await request.post(bookings, { data: '{', headers: { 'Content-Type': 'application/json' } });
    expect(malformed.status()).toBe(400);
    const oversized = await request.post(bookings, { data: { slotId: 'x'.repeat(1024) } });
    expect(oversized.status()).toBe(400);
    for (const data of [{}, { slotId: 1000 }, { slotId: 'UNKNOWN' }]) {
      expect((await request.post(bookings, { data })).status()).toBe(400);
    }
    const after = await request.get(`${url}/api/slots`);
    expect(await after.json()).toEqual({ slots: [{ ...slot, available: true }] });
  });
});
```

## File: `reference/1440x900-hero.png`
SHA-256: `66de656a431b2636b1ab95dd4e69a0b202cc74bc12f5c3db978d8bf4b0965b3b`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCUBU5d7H8UeFYR12
RUFQRAUXQFk0xVzLLEur65ZLpXZL65a2aL2VbZaVtmiLem+plVpulVrmlmuCC4sCLqAiCIKC7MM6
oL5nQBFhwJlhkSPfzz1XhrPMcmYgnt95nv9jlK9KFwAAAAAAAHLWXAAAAAAAAMgcAQcAAAAAAJA9
Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4AD
AAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAA
AAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAA
gOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSv6QYcl1Q5I75bkpCZIZq03KC3x/p4DfV5YFFI
jhA5pxY+MlT6dvCsvWkCAAAAAGQm58CCBwe+uSlJoAlqogGHlG6M/G7JgbizI743JOMoiv5top8m
CPDxGj5xZWyRuLPU0V9OK30y15eAvpPGTFu0/sClO/3EAAAAAKA66riVr/Ub+N628jAiae/MvkN9
HlkWmXN9RU7EsjF+Y2fvbsyXpXOjty6ZPmpSv9IWYr8Hpk1/+7eQJLUwTFrQ7AfGztxq+OvNCVk0
cuBr6+MMfQIy1xQDjoz8fCndOJOWKt2W0g39Mw51zNYdUdc/MMVRm/bG5YhGQunk4tHeVqhSYoK2
fDh91oeN+hcBAAAAgKZMYe/dxUkdGxSXW/Z9TlxEjLBQpp+KTC9rbqnTY04lm7gHetiJRipj9wcz
xs7+PcbEe9Trb3656M1ZEwMc0nYsXRfbaNqITUuTCzikdONfy/9blm6UKcs4Lql0/gTmnNq2+5zQ
/Dg6KqQvMcGbYzQ/kDe6dTw2c+Ol6zuGLHpQ06Vi0pwDmqChKClo+ayXRg4cXtrJYurUD/6MvD4O
pHycyEerli2YKO3g95/PvnojQFrj99qq69lbbuSXUzX7DPxod7WjR1xGzF+07o+1u5Y/1l7zbUpk
REpZJ47qHxoAAAAA7gwrZ28PZUZMSGJpYyw3PuSU8H74AbfM0OiyK7W5MQcShZu/t4PUuErY9umb
I/tqOtEPHvXe8vLu6ml7Zw4cO33Zb3MmTJIaUCM/PXVL14WcU6umje03YUlQWr30aEg7sGzB+kSP
iQvWrZ41c8zAwYMHjpw0de7SpYuf72JV+vyjNy6a+MBjmlbYAy/NWXcqrcJznrnst7mTNc85YOBL
czaWBiI5EXMnvL89OXPP7HGlzcMFQWkiJ3rvwlmvlTblpBf+5sKK/fTTTq3/4LUH+2o2PTjho+W7
L+VEr3lmypb49MgPRzys6U7y0t6mNlKnaQUcZelGRPKFSuuljGPkd7pmHGmRe/fES18dR7w+dUR7
6Ubinq2npCNN3PxHehsLkRe6LTJJ86HLjdoamix9bd93hLddUdLeOVPeX7QtOj5dKO1thSoxdP1X
kyYvCqoYNCTvW7BwZ5RaoTRpbtfjvkH2UmQZuXl3oubOchJ3706Uvjr1G6r58a6JWpWWodLcMHZw
thCadEOHhwYAAACABubgHuhhmRx5Kl1q8xRlREbmtR/cd7C3cVxQaeSRFhsUk2vv38VeXNr09qzX
12UEfvj9rm1fzXCLXTR91vwDN7qrqzODl+1QjH5za+if62Z2UdxYK9IiFk5/b3nRY4uXTA90UIi6
lxuzLTJZ2XfKRJ9KTTQTE80TiF753qQ5e03GvPnXnp8WT7QLmvva81+eyrnxnPesi3Se9N7GPd8v
nGQZNH/BhohcYeUzZ/W7DzjZDpq/JiJqR8T2WYEOQl2kdgh47NPVK3dt+2x2oNj+9mfro0vDmpyI
+dNemx/iOGXRkl1BK7+c7qMoyhOe475fPry9vffbm/+U7uHAVwOdRdPShAKO3KJCrelGmTNpqbpl
HBmRm4JLY4uBIwP9Rw52kW4m794RKoUFJq59R/oohVBF7g2VAsK0U9uCUqStHoMHelip43b/tl06
TOE5Y/3aA3vXHlg/xUvaFr9j1YFLFe7c2Gvmon+Cfz+wZ96o3veMHOworYrZuCMmR+TEBZelKn1H
dqk+30hcPfFxH6+HH5q9L10IZeDUWcNcTYSODw0AAAAADczSo5+LiIuMkdpTaedC02wDvF08Atyl
NfFSIyhJWm/nHeBokhy6OTTX4/lZMwa7Oji7j3z9pRFOKXs2nSq/Ytt+2PQZj3ZxMFGUJgsStTou
eO6097bbT1q8aJy3lagfuWlpuQonz/ZaW2g5ids2nTIJnPr2xABnh9YBk6bNHmQZs1vTuNNQGHtN
nDJhsLuzg2vgyMcClZkhN8bpVOLgM3TimEBPZzsH5y7Dnp82wTlxW5DmEnha6J/b4lwmfDh9dICr
g5WdZ7+HJz7oXl8vVD6aUMDx0c5t1aUbZaSM460/N4maJUVuDsqUvno8KsUWlh4P3u8hfZMeujlE
ExY4Bwz1t5cSjohtQZeSovcGlcYKwzSfs9zkSE3YIaV4i0ZLGcTQXqOXR2m+L46PTLmZqSgDJg4r
7ctkYmllYuk1crjmzuOD14cmxOwOjheaziAjPSxreHZlNTjKwklV0MpFm2KLdHxoAAAAAGhoCieP
sjIcGWlxIXHC3cPJUunh45RzKjI5Nz3yVLLSPdDNrigtNrmotb+/4/X4wsF9kLetKjlFVTZaQ2Hr
FuBYsW1flH5q0YwFe5ymL17wsOedavSrLyWnKdoHejtdf9KtvQa7K9NTklVl31o6OVte36KwVCrV
qvQ87XNE5MRu+/K9MaXjXHz8n1kQmZmelFsk1GlxiSoH9wBnS4EKjEST8db9w44mJR45H1/dDl5t
nD8b+a8a70OdFLIjqPQTGbNweq+F5evzQjdFJg1u7ezsPaKf7Z5NmaFbd25XhqZLn1XvoYPcKvSG
UrgMGul/4yOu+d4p0PHmd0pbe+XNfa08+472X/lhaMqedb8XJWnGp5R2Bqnh6WlqcMz2sSxK2vvh
lHmbk/OC1+2IGTlWp4cGAAAAgAZn4ubvZf9baFBsjIhVe46T2jsmJu4BVimh0bHKkEThNsnDQQjp
yrGJ8S2DTEwUmkEoNyhMbt2odPH2F6GRe4Oi+7r51F8EYOnmZifiYqXMwrOalpWODa5qx88UXdr0
9puLVENnz5/k5ebibHJp1bQZq6+/cAWtuaqaUMBhaWK64el/P7n6x71nT1fdKqUbG6dOszU3r+ku
ii7t2RShtTqNKmTHnuSBE93s/If1ddq0JTl07SLNagv/kf5ums+dpZu3o2JbplotnB6cNDvg+s9Y
UVpCsmhtIrR3RtKMeRkToAwNVgVt2a75vsOwB911+RCbKB2VZT8i6lyV2qCHBgAAAIAGYOUS6Gm5
PWTvNpM8p5EdNBd8TRy9vC02bdtRFJ3rNLKL5hqtg7uT2BsTl1vkU9rrISczMjpD6eailL5RabtP
hd2gl18avW7e6zPmiUVvTqyvjMOy/WB/p1V/Ll0Z4f3yLWU4ioqkBKa1k4M6NDJRJVxLG3G58ZGJ
Rfb+TsqKyYyWp26i2X5jj6KUyDgp5Ll/kE/pnaQlxiTnCTfNbg5uLoq02JCk3ECHW1+dQtMULBJN
VNMqMiplHL88OXVgx86V1vdq1/726Yb0KYkL3hxaLN3wmLnkSNSOiNLlSFlJixvVQK28hw5qf+MA
e5+RAa1LbyncRk4drRlwkrh6yqQHH5k25pFJ/byG9hr01qq4miIG54DhDzhdv63wv7UziBaJm2fP
GDNq2sgRM1bHa75XegS0Vxr40AAAAABQ/+w8At1FzM7N0RZeHq1LswBLtwAXVdDO4HQ7r36aXucm
bn2nDLYMXfLV6gMJaWmx25Ys2pDsMqJKac9bKFoHvv7ep4Mzls6Ytyqivho+VgFjZ4xuHbN81pgJ
C5av27v7QMjujWvmTpv2/OJTOVbuo6cGiN3L56+LSEq7FLlxyaJtuf6THrtNQRClnZuDSC4vJmDi
6O0mkg9EJxdJl6gjVn2wdHPy9R0d/B+f6Jmy+u0l60MS0nIyog/8uWqrZioWE00YlBLTVNt6TW6a
WBMjo0oZh5RubHj637dNNzQ1crfujNHc6DAs0KW8J4WJW8BgTXwgYjbu1RSMsXIfNrhD2Sb7fvf7
l1ettfKZseijGcM87RV5yfHnYuJTFB7+o2ZK0UONaaJDl5HDyu7N2P/BigNMtFMlJ8bEnItPFwon
7xGz31354UBnE0MfGgAAAADqn4Ond3vNF/eAGxd0lW4+mpv27oFuZW0Wu8DZH80dLDbNfmbIoJfm
h9hNmf/e9Nv3y7CTMo4PBqfUZ8ZhN/idRWvnP+aWtnfR3HkvT3/r5fk74x2GThujqffp/OBri+d4
Jy9776FBT05dkugxc97cMa63adKZuDww0Vu1ata9ZdPEqloPe/210eK3qYMeGzJi3h7nxyZ7W1zf
08p9yqJ5s30Sl894ZkjguLHT14aqNCNiTJz9Jw622DZjXNOcJrZZvipdND1FJSVP/LRs79nTZemG
pYmpaKzSdn80Zsa+dGXfT9e/N6ypTfIDAAAAAIBumlANjorK+nF8uffv/9w7sNGmG2kHls1ZEhwf
nShFUPaDK3QGAQAAAAAAt2qiAYcozTjeuG+YaMSK0mKjNDVphH3glIUzAx0EAAAAAADQrokOUQEA
AAAAAHeTptuDAwAAAABwBw28d3RmVraof1Omjpsxc4qoU8uXr1n05XLRuEVE7RBNCT04AAAAAACA
7DW5aWIBAAAAAMDdh4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA
7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsE
HAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcA
AAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2jEQTEx4WJQAAAAAAuNv5+nmJpqRZvipdAAAAAAAAyBlD
VAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4A
AAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAA
AADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAABAAAAA
QO4IOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9
Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAsv87ggAAEABJREFUAADZI+AAAAAAAACy
R8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFw
AAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAA
AAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAA
AJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABk
j4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPg
AAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAA
AAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAA
ACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADI
HgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfA
AQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAA
AAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAA
AED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQ
PQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+A
AwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAA
AAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAA
AIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAg
ewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4B
BwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEA
AAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAA
AADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA
9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAsmckAAAAmrzwsCgBAMDdxdfPSzQlBBwAAAAa7Tw7
CAAA7hbno8+JJoYhKgAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSP
gAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AA
AAAAAACyZySaGB+voeKuEBG1QwAAAAAAgFL04AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcA
AAAAAJA9Ag4AAAAAACB7TW4WFW2MnQZN/fSdh70d1HG7V855+/colbTSwn/OkmVjWt/cK23v7AkL
ticX63KHHhPnLZ6YO3/KvBr2Vzj5T58zbVQ/VyuhDvn0pedXnVOXrlf6P/bB62MDPe1MROzyCa8t
iswTdaM4Yf0X725Jvbmizb1vz3nUXUR//853QeYPvT9niKtI2jL3iw3ZPV75YJKXtciP+uWdz0ON
h7/0weh2xhXuqLr11T7wxaiNP/+1Jyq12NrJ07fPo4/2dS+98//7PDSn4n6uD82bM6SNcekROxa/
83NCiXWPFz+Y5Gt9856yo3Z8/3Pw8YuFwrjVwOnTn/K1Kr64/5N3NqX5Pv3BdC/j6C2ffL77ovtD
c14a4mqu/cmUPfl06Za5srVr9+Hjh/dzNSt9yODP3/k15ubbpQx89fVnvETU959/cdhs1JyXhrsa
V3wsc+37m4nilD2ff/FTgue0jyf3tq70BgR///2WIwmFZm26j54+btD1x9Xc5znN/RhZtWnnO3z4
6H7tpOeefXjF/y05XlB+sLHHtI+f7e1QHLv+iw/L3kRjpYtXwKOjh/q20eVNAAAAAIC7HAGHFDT0
nfXO497KS5HRCu/B09+eHvvM/EiVUCcf2LJKOJpIOyjdAx/s4qDKTVfpkm5ITd0uw0a6q4Lmhdac
hihdPJxFclyulZuiwlpjpUMXJ5PMuDQ7T6WoB0atfQO8HDTvu3EbTwepaazbazJccdKO71f9FWvm
4tWjjUiNDQ+JHRTgbm1s3Kb78OFmF9POHz6cUODgEejbytq1o/X1proqITq1xNjIKD85+mKBr7VZ
2dr8hP1ffbX7XLGyg29H87TUtLSCYmF183HSotZ/vzvRvPvUp/pXl27cZK40K1Zdij647KsC8zkV
MhQH90BfJ83RxkrPNkalJ6mV2YHzsRcLhKtx/sXzacVG0pqbd195/+rln9/4/a9HEpQdPFulRR//
acl2VyldKr8j6Qx4GidEHd/7/Yp881em+15/XVbuPXq7l34OrNu1ufmo0pvYw7U4ITx895Js0zlv
DHEl4gAAAADQ5BFwGDsEDPR3UEd++d7zm+xmrZ43st9AjyWRoari5D1rF+zR7NB+9HuDHhTRB/bG
qHS6R3v/oQ84JG7fdCq9xt3UMb8/P+LP9iPfW/mhT4XVxcnb5o3dZjto7pKFD4p6YOY5aPh4L7MK
DyjqV35q7MUSI6+hL73UtzRPKSg21jTHjR28ho72Kr64PyE8Ic29z+jxXje7O2SnRiWUSEGMQ3RI
bGxGsadzafs9J3bHQSnd6PVSWfu/IDvb6GY+U5x6+Md/gtJsB776r3469GhoPWjyB48qDy/5all4
7OHYHN8bgYKZq/RMelbseGHt6u5gHHMxNjO/t1labHKOsOvnalX+uFX3r/Y0JBwNTxD2gya++pRz
ws9ffbrj+IHYB9xvvBFW0hl4xkuEr/y/r44lxGYWX38+Rm16Dx091LHK61F6DX10vHuGprvNxYS0
fOGqyzMAAAAAgLsaAYfCycPFSuQmq90H9RPpaWrh5tje3ji0vLOGonXgg12simKXb4vVKd9QuAQ+
6m8SvXJTdF0NLalbBdF7tvwcVdo3wavPIC87Ud/MW7k7iKNRmz75Knn40Ht7eznetndFflp0bLaZ
q28P9+yjG6PPZw911iQj+ZnRsZnCvLuve1nj38y6Qqs+J/yvDVJM0PvpR72shI6M7Tx9nYzCYy5e
VJX3BClIOLj+5/PmmvzFvd8gLykqMXZwluKDwwlJ+fnKiwk5wtrT0+FmPFR1/2oU519MThOmnu52
5sLMwb2VmYi+eDGn+JakqSAtNrVAiDbW5T+VJRcP71ifpunBYe0eMKi3c8VTV5ydGpstbbC1pvsG
AAAAABBwSIGEQqkQQq30fniGZ25ojlqYWCpNKmx26zvM27IocmWwboGF0q3vaG910Keh8WrRKJVc
Cj94qfSWvfDo7WV327hBD8UZB35cuSO2UAqHzF3vfeaZvpoGv7Hz0OlPZ//4686ogz9FHdzo+dBL
04e419TjoDg79nyaMPMsVglj44KEmIT8vg6a/YvzNfdrWkN7Pic6NDrNq7eD0JGxuZmmL0Z+yc1V
abFBO2I1N6xVnr292lhrAhrPNqZBF89fzG4Vm1Zo1sa9TcVTVnX/auTnF0gPY2xcOjjI2MhYlGRn
F9585od/mHm49JZDj6G+rcpfYk7ssZ2ld2/m5dz7ZsCRufOTt3dKX9v0eHL6A+51+RYCAAAAgFwR
cKjVKimKUKRtfe/5ty0nLF0yrEitKirfauHx4EAPk9zQraFxOgUWFl5j7m+fFrwoKEU0UsqBr77+
VMWOA8KoSmJg8KeiIDshIfFi2e1MTR5RetfGbbzGv+E1Ou3snp9X/RK+4+fDnm8Mda4+plDFRqWW
FBfu/X5V6bdJUdfLcBibS8dkF+ZrHVNj7XG/l2rPgeNb9pz3Gt1OxyZ/cb6miKe5+c3Xa+Y78eOX
Kg05Ubp62hlFpyZIGUeakYOvc8WERdv+2klhivQwxcWaMEX6t1gYmVub3tzs4DFwkKenq7unZ8X7
N/IY/8qrWoaoGLX2cjeOjUlMy8jnRxgAAAAASjFNrDotObNI2Lm52SqVjh5OCqFKuVlMVOk+LNDd
JOfUtpBLuuQbCif/kYGWMVt3ROpWraNRMDZzMNdUysjOl/5VXZT+tbayNqxTgLHz8A8+X/FD6fLx
8Os9C4pzLqZpcgRjh479hvdoLUqyLxbUVPcjOykqodDM66EXX/33K8/0aW2cqSnDIa03t3VtYyry
zx+OLZt6pbi4wr1YefYZPnp4bweReGB3VJpuZUWKc2KjkguEso2rssZBHsYOrk7WIjUqPOaiMHP1
tDVoRIixuYOtuSi8GCtFEmVDUcwcHMzK78rKvc+jw/v39nLWbbyJ0mv4uFef8bcvTtixJTpbAAAA
AAC4/CuKk0OCI4t8Ap5/b/GDCm9nkbQ1uDyesPceGOgp0rbuCNVtdlinwKH+4tSi3Yk6pSHt+04Y
4+/p6W4lFG7Dxr3tFhu08s/t8WqnwIcnDHZ3C7AUJoq+U6cr4yI2LdsZVX+JibGdu2crsSP0q08y
3UVSTJqwH+TuUKGZnR21/+fi0gjA2rn3oIDyARHVra8sP3b93A0JbTy9XM2yo49eEkYebWoKFPIv
xsZmG7Xx6u7l5Wicb+S58eCBqPNpQ53bGFt5DQ1wifrnyFdfpPm6W2cnF/d++qWhjjePtHYfPtT9
8M/Ht+xJvm0njrSo7Uuik4/GqkSbe/u53yzbUV5TQzMryqD+vqUnwryNZxvj0OOHY4Wxh2ebip1f
tO9f+jKSDqzfGFu6waG01om1e99+rqF/7Vn1+UXbtOhU6XEHed62XMjNGhzCul2/QT0rzA5jbO3V
f6j7sV/Cdx9O8BzKNCoAAAAAmjwCDqGO2bHgU/cPnh/o7SmSQn5bsDAk/Xo+Yes9zN9NXNq0NTJZ
l8RC6T5yTBdV0LygeJ16ECid/UdPeti59LaDz8CRPt4mB3Zsjxf2AUMnjnEvXa3wHDzUM8c2cuPe
KFX9TXZi5j585Ki0TRvDY2OMlS6+g0c/ektYUZBwbG9C6S1j16QKESUAABAASURBVDa+PdzNjWte
X5l5u0HDu2/Zc3zvjkIzB9fA8cNHD3KsvjlenCblG8LMq41V6VQrdq4ORiWlZTjaWAtzz0dffcN5
y5b9h8OPnTNuNXC42a2z3Bq36T24947YoAO7owZN7O1QU5tfus+jwsjes8+j4x/w1FpTQyjzPfte
DyysW3k6iOPSi23j7Fqpi4XW/TUyjx/453jpLft8935edsbm7Ua/Ot36501bojKtez80fXx/Tx26
yZTX4BDGqe69e94y/a2xc++hnluWHN+xJ7bfU54U4gAAAADQxDXLV6WLpsTHa6ioH/aDXlr2Tpc9
M15bFNkQ86dERO0QAACgjoSHRbXz7CAAALhbnI8+5+vnJZoSanDUFWOlSNmzbNn6Rjo7LAAAkAFV
Zk52WqYAAMiWukidemPmBTQwhqjUleL4PWsXCQAAAMOVaKbaKhEAANm6duVqYX6hwJ1ADw4AAAAA
ACB7BBwAAAAAAED2CDgAAAAAAIDsNbkaHEw+AgAAmrjsjKyC3PzWrk4CaHCqrBxVZo6TW1sBNLg8
VV5manpbd1eBuxQ9OAAAAAAAgOwxiwoAAEDTYmJm2qJFCwHcCQpTE6WNlQDuBGMThZWttcDdi4AD
AACgaTE1MxXSAtwJJqYm0iKAO0GhMFbYEXDczRiiAgAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0C
DgAAAAAAIHsEHAAAAE1LYUFhbrZKAHdCUWGRKjNHAHeCWl2ck5EtcPci4AAAAGhaigg4cOeopYAj
i4ADd0ZxkTonk4DjbsY0sQAAAPVIihJKikt03LmooOjqlStZaZk67t+8eXMrpjwEgHpWWFBYmFeg
485XikuuXbum+29yidJG2cKItnkd4CQCAADUI3VBkVqt1nHnkpKSa1evFebr+me0UYsWQugdcFjb
2UiLAO4EpY2VtAjgTrBQWkiL0J+UWej+m1n6NS79q/v+EksrS4G6QMABAABQj+xaO+i+c2Zqeklx
SUtnRwEAaDQsrCwtdM4givILUxIvtnZ1Emhw1OAAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEH
AAAAAACQPQIOAACApiUvJzczJU0Ad0J+bl76xcsCuBMK8wvSklIE7l7MogIAANC0lJSUFBXpOnMt
ULeulFwpKiwSwJ1w5crVQj5+dzUCDgAAgKbFxMy0RYsWArgTFKYmShsrAdwJxiYKK1trgbsXAQcA
AEDTYmpmKqQFuBNMTE2kRQB3gkJhrLAj4LibUYMDAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQc
AAAAAABA9igyCgAA0Hit/2Xziv/9LOrWtdJ/mwngDuDjhzuofj5+rRxb/rDma4FGgIADQEPbv//w
iy/MEXqav+CtB4YNEADQxJSUFLu4OL362nMCAND4hIdFbdy4XaBxIOCoe4WFhSeOn7506XJGRlZ6
elZGRmZmRnZmdnZqSnrKpcsWlub29rYtHexsba1t7WztHWwc7G2kG21d2nh6uAsAANCE2bayr7pS
aWXZp4+vAAA0Prmq3EprTMxNXT3cBO4EAo66kZmZHRYWdTT8+LFjJ06dPHvlypXq9szLzZeWhPNJ
VTdZWVn26NGth2+3nj27e3X3MFYYCwAAAAAAoAMCjlqJOHZy06YdYaFR8fGJotZycnL37z8sLWXf
SjFHr94+Y8Y94mBvJwAAAAAAQPUIOAx0PCr6229/DA4KE/Xm6NHj0vLjD7+OHffw05PH2NnZCAAA
AAAAoA0Bh95Onjyz+Jsf//nniGgQhYWFP/6wYd3aP8c9MfKpp0fZ2loLAHevH5avyy8o0OsQV1fn
hx+5TwAAAABNGwGHHqRoY8nin/bvOywaXEFB4Yrla9et3fzEEyOffHq0tbVSALgb/fTTr+npmXod
0r9/bwIOAAAAoLmAbv7339VPjH3hjqQb5fLyCr7/fs1jI585cTxGAAAAAACAGwg4bq9YXfzaqx9+
+82PonGQru4+/fSrO3fsFwAAAAAAoBQBx21kZmY/9dTLjS1NUBeppczlv0tXCwAAAAAAQMBRs3Pn
EsaOef7E8dOiUVr87Y+zZ31UrC4WAAAAAAA0bQQc1YqNPT9x/Isply6LRmz7tn3Tpr0pAAAAAABo
2gg4tMvLy3/pxXfz8vSbrPGOCA2J+PTTxQIAAAAAgCaMgEO7N2Z/fCExWcjEz6s2UnMUAAAAANCU
EXBo8d13v+zfX/fTwdraWnv5eHZwczE1NRV17e23Pjt7Nl4AAAAAANAkGQncKjgo7JuvVoi64Ni6
Zf/+9/Tp6+vm5tKhg2vFTRkZWReTUyIjow8dOhpy5Gjtx8IUFhbOnPHe2nWLLSzMBQAAAAAATQwB
xy0uXLj4+uyPRK0NGRL4wotPu7u3q24HOzsbaenW3eOJ8SOlb/ftO/zxvK8vJqeKWkhMSH7j9Y+/
/mauAAAAAACgiWGIyi0+W/DfnJxcUQtWVpZzP3zti4Xv1pBuVDVgQO+Nm74fNeZhUTv79x3esZ1i
HAAAAACAJoeA46b4uMQ9u4NFLdjaWq9a/dWIkUOF/kxNTefMeentd2aI2vnhh3UCAAAAAIAmhiEq
N33//S+iFqR0Y/kPn7dr31bUwujRw4vVxZ9+Yvi0ryeOnz54MLxPH1+B6uXnF5w4EZOWlpmTrcrK
UmVlZ+dk50q3i0tKbGysbW2tpHfTzs5auu3k3Lpr107irlNYWHjuXKIU6l1IuqTKyc0vKCwsXaR/
1EUlZhamFmZm5hZm5uZmVlaWtnY2Le1tHVraOTjYtW7TStx1MjOzo0+dzciQPggq6bOQlZWTnaXK
zslp3qy5lbXSxsbK2trKxkZpba20d7Dr1rWThaWFAAAAANDIEHBcl5qa9teWPcJQUstHSjcqVRI1
zPgJj0r/1ibj+GH52jsYcCQlXdq6dU/yhUuX0zMz0jNTU9NTU9JMTU0tLc0tLS0sLM3atWs7aFDf
e/v3MjOr+9lkaiCFGmFhUWGhUaFhESePn7ly5YqOB9raWPe6p8c9fXz7BQa0cnQQspWXl799+75d
Ow/ExMRevpwhDNW+vUuHDi5dunbq2Kl9505ubV2chAxJoUZoSERISIT0kdBrBqLmzZt37dbJ39/H
z9/L399byoAEAAAAgEaAgOO65cvW6t7irerLRe/VSbpRRso4EhKSfvl5kzDIoUNHT548U3O/g6jI
6C+//F7oafrzEwMCemjdJDWet27du+WPv8PDj1fdWlgqLU3TqD5x/PRfW3ZLNwYM7PP4Yw8MHNxX
1LMtf+5at/bPY8dOCINkZmVv37ZPWqTb7u7tnhg/YvSYR4Ss7Nt76I8//t65o27qs8THJ0rL7hvj
uSwszLy8PD27dPLy8ujarbOTk6NoxKTP4W8btm3cuC0m5pwwyNWrV49HxUjLDys0w8F69Og2ZuzD
wx8eotedfPvNj1LcpnVTenqm0FNExMkpk18TenJwsJ2/4C0BAAAA3C0IODSys1W//bpNGOqh4YP9
/LxEnXrxxae3bd0rXWQWBpHyms8+f7uGHaRGe1hopNBTRrr25/PZgv+uXfuHukgt9LFv70Fp8fP3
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
AAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcA
AAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwEHAAA
AAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAA
AAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAA
AAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAA
AAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAA
AABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAA
AIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAA
ADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA
2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg
8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDN
Q8ABAAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYP
AQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwE
HAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBw
AAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8AB
AAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcA
AAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwEHAAA
AAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2Lz/BwAA//9TGhXcAAAABklE
QVQDAChKbbZcuOf6AAAAAElFTkSuQmCC
```

## File: `reference/1440x900-scene.png`
SHA-256: `e8d941f5ce507c4823a9736ab7b75bd052bd19482bea75882f3c6b97681dd457`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOz9CVhU58H//5/n+58Z
FhlwAFllgCCLBlAJiAqaQCqaEONel2rSGG1dnhiNbUjTYFuxaTSLS+rSxy0JNmrdYhKMYgOJghsE
UYiySNhklUUYZJnhf12/MzOIoIJoTOLR9+siZjhz9jlzOPfn3Pd9ZMXlRQIAAAAAAICU/T8BAAAA
AABA4gg4AAAAAACA5BFwAAAAAAAAySPgAAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAA
kDwCDgAAAAAAIHkEHAAAAAAAQPIIOAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSP
gAMAAAAAAEgeAQcAAAAAAJA8Ag4AAAAAACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AA
AAAAAACSR8ABAAAAAAAkj4ADAAAAAABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAA
AACA5BFwAAAAAAAAySPgAAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAA
IHkEHAAAAAAAQPIIOAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEie
THj06C6n7P7kaHpJs6m9T+TsCcP6mokDa0598kHsJaH/hNf+d7AyP/6DNanW0+fPHarSlads+ccX
ea3tU1sELnxl2gCz7hbQWJay98Ch78o1rYJp/2fm/36Ys1wQ6jO2L9+T3feZ1xYOs5PfGLf+3H9W
/1+mpv1359Alf4xwlnc1H03WJxu3fGfx/B/njrRvSNm2efd5WeDvXpo2UCXcnaa8nRs3Jl29McDt
mdcXD7PTFR98b/PxCtsRf5g7zr317L8+3F0xaP4fnnWVXzm5fuO+XHEvyJTWDh4jwp4P87SUdz37
+ozN4sY2dRgic5u6bHaQjfhKk/XZnn2JBbWChceIsb8Z17+7+ejK4t7dmFhyY0CfsLmvTXYRyk9u
/MdXRWa+c978tY8sd9c/YrPdpy+Z3d/SsJO/F5crM1XZ9/WNfObZgX26mX0njfkH1+wpDJw1P8Kx
y0l0hv1wud9vls0YbNlhePXZjcsP3DhIZG6T/jRrmEOr4cMyffaPc8P7ynWGda4dqF9Ps7s8qIzT
FunHlynt+z4eMSpyqIt+7C4OKsPm6HdLao2gHje/bYt0V46t2fh5QWuHkUwH/e6VmQOV9amfrtqe
1dw+WCZu4AuDbQQAAAAAvxBdZepX+w6m59UISud+YdMnjHQ3lBca8+P+b09iboN4Ma9ycxsW+cyI
ASq5vshwdt+2rzJb+4373YQgh56WgR4+j17A0Vgc/8kX6SUWas++tblZ+7YlOokFePO2N5tzz2aX
+w66dSprt8CBDvoDSqb0sO9+p2kyd8Xu/q7B1L7f4/bNldVlGrG83fUBZmbvFxZmmn0hNbvCVP2E
r4enp1Lek/k0lxw/cPB8s9OoWePuOt1oJ3N6YpCHpX5zZH376perMw6vyjxVHtHX9tYJTJUyTc3l
9IM7a2Rz54d3HQTIHAIjhtpVX807lVUq2D4+tJ+1jYuT4ftYk/rF7qMFTfZuHsLlvMQD+/o6vDT0
TusvM8xBvzCZnX/vG6upKUjN13h43m415c21JZeO/99O4dW547zMhB6oz03JbHKIeML2Xk4GZg5D
I4eqLmSm5jYoPQcNGuCu1sc2cjsvW9PTlwvLm4W+8qaK4tpWmZ2n7Y21uYuDyjh+v0BPWemFrFOx
O5vN5ovBRDfjNlXkF9YLMplQmVOuiXC0FgfJLVxHDB3h3lB5Id14sLlaqzzsTdsnUbr5DnK30L+y
dLHr0T4DAAAA8JPQlafui03NM+v7uL++CHBob6rH4hH6G+FNVyvrZU79fezkDXnnsw59InMSb/pa
1mYeTCx1CAwXsuIPZnr8frC18Ih65AKOpssZmSWCKnTK3OkOpXs3b0zMSikIc22/ed56Of1C1ePu
N09l2jfo2cl+lj2Yv648M+Fcg8xt1HzD8adr1LSadze+3KH/yMl97T7Jyq628I14RrzV35P51OYk
7j5YIHg+MzXS/UcURXt7hz0T6X6bEn3thbOFTWE3DzXzmfTmFJ/qxI3vJZV+d6lyhKNzV2GAeZ/B
Ec8Obiw+mJtVqnMbOe5ZD+PK62rzThVoZG6TfjcrUJ750T8OZJ+6VPlEkF33oYJl32HjnvW5zW5s
yBLn5m5601CZZ9j8hYG647Ef7ivIOl8e4dWDXaS78v1xcX+O9ba5p7DT3HFwhKOrZVVmboHdE2Hj
RrRFNsq+7tayS5UFV5sCTWvzyzVC78C+Fu0BTc8Pqra5uQc9+0J/4dx/Vv1fZkn+Vd1AZdfrqtPk
F2jkboH+DakXckvrB1vrF2PmOjTCVdBkfXLppoPNQCau+bPhfe5p+wEAAADcT5rLuSWtpoOmT585
UJb1yYdbvruYVz3U2UEu2Ax+adlg/RiNxQnrtx+qaNXXm9e1NutkygF+3kJ5ynfNrbrubrE/3B61
gEPXVFFeK5h6uPc2E8xUbramwqUr5Q06Y8Ahs/Bwl1V+d+mKw82TNV9OObS3WBxJZu0eNKJ/NwVy
zeX8ylbBzrOfcRy5ufLeDq3u5tNafnJfeavg8OzkQOcfdeBezU78qvU7maEqx7Ag97YaATJnN7v6
gtScBu/bTCI3s+/vYZ9UWl1c2yTc9dJ1VwsrmgUbBydLuVywdbIUsquLa3R3CjjqL588eChbHEem
8g0P9Ghr0yJTeTq05p/Nrg663TRyOy9PJ1lB6eWqJp272Z3WU1dxNuWyxaDfu/U8bugJubW4pUL6
5fKmRovKyw2Csp+HzY2wpecHVYcVbarNr2oWBDvL7r+5DYUXqlrtRwweeCX7u4K88iZfyzuGPK2V
3yUeqtHX4FC6DR4W6EgdDgAAAOCXIpOLF/zNlRVXmxpllTXNQmtDZb1YBDSUGXRlCe9uPFQi3sHs
O2LWKF99GabP4+Fux9ZvXC30Hvq7sbLLGQmncps8R0QEPnL3Lx+9GhxNzfqeJGSGdhlymVxora9v
73zAtI9/v6b4jMzyvjdPVlOQmligf6Fs8Ajspiyqa9XPX2Zm8yN37B3mY+hHoTw9tXxEX5cfcci2
ln6XWmp4pbb2G+RuzFBkMkvPQJuU498VOOluN5FcphRXqrVVJ9y91uZmcTIzmUy/JFMzcT71DU2t
d5yq6vukKsOr3sLAQdcDDrEc7mdXfzz93NXbNtWQm1kYOp5ovePs9T2SHM+qdQgK6nu/C/Xmth72
pqkVxZX1toU1zaYO7p2afvT0oGqj+W7n8u8Mr6x9RwzstilNfVVeRbPMXqhvkpkJDXkFV3Vedwx5
BE1B5vEC/QvT/o6DCDgAAACAX46le9Ag+6xTBzdHHzQOaG5uLzjJLTxGDB30XVZm7uWU45eGDegj
FiUsBzz/2nK/9HMX884lHnf3GzZuop258Ah65AIOuZmpoXiuPzhadWIpXaayvNHGQe7gF+iQefx8
+U1TmfpPef33PWlNIJeJpXehtam6B8Xqe5+PzCk4UHXh1PenjmeOmPEjOoO0DfvD/Ns1UbFwHep2
fGdGtuXtlq5r1egjItN7CVZkpvrJWo3piOEbKrO4c0HaetCcP028TRMVy76DBljsOH/Rruk2E+ma
GsSFyMSP+44rWn3p5IVWj3G+dj8iK+qChZNXb1luVWnF5SvVMmt/h471eXp8UF1n3W/oCE+Pvm4e
no6W3a5qU3VuYY3QXHP03xf1v8ouXNaEOVrfYetkHpPmz6GJCgAAAPAgsPSc/IdXfM9nlTZaqOpT
dh9tMNwfNlK6jnjWdURYnr7LhZSTlweNczerzzkZ/53G9Ylh4wZWxW87sC7eIXz2lHD3R+6u5aP2
mFi5qU1vM6G5Mv9qk9BUW1DVLJha29woq8vMevs8YavJvVx7rwGF0sZBKQiVuZcqjTUcdLp7qenQ
/XxktoHhIyIi+so0WYnHi5uE+0/pPthbXp5Xcmv1B11TTUFetSCzuad+KOUW+rYV1eWl9TpdU1Vp
vTifPsp7/9LJnJ7oZ11dUHSbXaCrzc8tbRWUDrZ3mr2u8lxKkbzfsAFK4f6TW/cVP8eq7HO5lYKp
GHb8mPhA6R4UETFs8IA7pBviFtWIB7DMduisWfMXTn+2v2lreW7pT3GUAAAAAPjpmPfxGToifETf
5oKqVllvZ2MrdV3T9YKhzNRSvHnfrDNc6lt6DZs8PSLIy7Q08WiWmW/4gOaTe1NL7q0sKmWPXA0O
S7egQOf0xKQ9myt61+ZWCfZDh3l2LNnKVAMGe5gVZHduONHeXYL+gRcjhvp23RWlvO/gcP/03eeP
bvxHvk9fobLa4tnfT/S5fpu+tTwj4WCtcT7qoYGDHcx05RdPJuVmFzQIra2Z8V81efqNGOFueaf5
iLf/nQPDBiXGpp46njViyuC29dGc/deH/z5vEfaHuT3re7S9Dw5B1tcv3PjkUSMzh8EDbU8lVnUa
venyqZ0743MvXWk19R7ho7qHwrq8t29Yv/jtWQf/LzZduJzXpJ/PnetNtPfBoX+KyrBhXu2fl8ys
r9+gvqdKOz36VL+T4/51tuhieaus77ChDnfYEY3lJ09VqYY+o+55Da6m8tTPDhXpxxePlqBhA1Ty
xrKzSWezL5Q3G3qyONjkHhg62NkwQzN7Tzt5evZ3BYK8X8dHlgh3c1B17+aDyqa5NKeq1dLH19/T
w1ynrHaIv1iedbnJt/tnG3fog0OwdAkM9XN+JKu0AQAAAA+ExuJje0+WymWa/KzskmbT/oONz0Oo
v/DFhzsvK/v2tW4tz8ytajXr59rpgYytTY2tcgdPX7eGlHxN86PX2+ij95hYc5fI/31JuferxAtX
lU+Mmjl5qEfngpzcpl+gp2n2+c51F9q7SxAsmrwCuyuLyvsEzX5Jefx4YmJm+netpv2f6VRDQXM5
NfGy4ZXp4319xYCjqSJDHFOjH9Jc9F1qUbnpoKHuhmeMdjsfQR/VhIe5pe/LSjxe7jPepfObPfxY
b/TBIbipgp7oMBO5mdMTPk6JSaWdxm/IO39JzD4eHzdq0hOqe/qmyK0DpywSjh48lF6o6zvipWd6
1O3NjT44hD5C/0CvDoGU3NZ3aN/4goJO42suf39RMLXvN2LcM8P63mH29bknM+vv9umwV7NPn8o2
vFI1ugeJAUdT+am4U3mGQ0aTm348/6qdv6+zuWGWlrYe1kJ2iSDY67tW7TSbnh9U3bvpoDIvz77c
LHMwtkmRK+1tlUJBUU6VbsAdumtp74NDkFWpnyDgAAAAAH5JmsuZqWI5Qryr2n/ouOm+xibnchsX
J3nm9xevFgmmKs9B4eNGBXUqR4i3TgfL1seuSrR4fNZL6kfvkv5/isuLBDwcGovj3tt8XBb6yuII
Sqc9oqtN+dfmeMuxr7zQ//4+PwUAAAAA8DN79GpwPLx0ZtVoPwAAEABJREFU9ZeL6i18pwWRbvSU
rlk2YMS4Af1INwAAAABA6qjBAQAAAAAAJO9Re4oKAAAAAAB4CBFwAAAAAAAAySPgAAAAAAAAkkfA
AQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAAIHkEHAAAAAAAQPIIOAAAAAAAgOQRcAAA
AAAAAMkj4AAAAAAAAJJHwAEAAAAAACRPJjxiCrN+EAAAAAAAeNi5+jwmPEr+p7i8SAAAAAAAAJAy
mqgAAAAAAADJI+AAAAAAAACSR8ABAAAAAAAkj4ADAAAAAABIHgEHAAAAAACQPAIOAAAAAAAgeQQc
AAAAAABA8gg4AAAAAACA5BFwAAAAAAAAySPgAAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAASB4BBwAA
AAAAkDwCDgAAAAAAIHkEHAAAAAAAQPIIOAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAgAAA
AACpI+AAAAAAAACSR8ABAAAAAAAkj4ADAAAAAABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAAAABA
8gg4AAAAAACA5BFwAAAAAAAAySPgAAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwC
DgAAAAAAIHkEHAAAAAAAQPIIOAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMA
AAAAAEgeAQcAAAAAAJA8Ag4AAAAAACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AAAAAA
AACSR8ABAAAAAAAkj4ADAAAAAABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAAAACA
5BFwAAAAAAAAySPgAAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAAIHkE
HAAAAAAAQPIIOAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEgeAQcA
AAAAAJA8Ag4AAAAAACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AAAAAAAACSR8ABAAAA
AAAkj4ADAAAAAABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAAAACA5BFwAAAAAAAA
ySPgAAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAAIHkEHAAAAAAAQPII
OAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEgeAQcAAAAAAJA8Ag4A
AAAAACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AAAAAAAACSR8ABAAAAAAAkj4ADAAAA
AABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAAAACA5BFwAAAAAAAAySPgAAAAAAAA
kkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAAIHkEHAAAAAAAQPIIOAAAAAAAgOQR
cAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEgeAQcAAAAAAJA8Ag4AAAAAACB5BBwA
AAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AAAAAAAACSR8ABAAAAAAAkj4ADAAAAAABIHgEHAAAA
AACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAAAACA5BFwAAAAAAAAySPgAAAAAAAAkkfAAQAAAAAA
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
1LfK5a01F9qDGHGtTZ3cLbKTyvsE+yovFHQMOISagtTEAv0LZYNHYDcBR2tzvT6xbco5eajAVH/N
rWtubtQJ1/enrvpSam6zzH1wDxvpAA8ZAg5JuNHJqBAaMia8/+LfvLdpa+qYdU8Z748qlCrb9qJY
y7Wqep2Js7WiQ+HMxNlCIdRW1WvFWTn593dq+SY5u8Y9/2K17cBAf3+Fu3ZPUl6VUkw9LMT4Q/8n
wbL//E3vOa/ZuHHNe5+vEZz8nxw9ZeLMZ/rbmmirNA2Ctvjd5597t/MqulVdM75QKCxslN1VHq/P
jhfP3m4zI7yNf3xs+48Jsf98zzeHs57zGcgVFgzkSs8+SqGs5NAPNRP72Jvqb1HqTOVyfatX8SKk
trZS/Msu0+SId5Fkdna/6EMNTUyVdjKhwnHEB0/72OkHyARTpZ+pOFwllq8qmpv01yDN9Q97Hxxy
pbdPYFDHx8QKyXf7oMqutT1FxURh6+Ti5GxBEPoo0lXs37d5aa7Z9Elz33/Cvj0sMFHaiV/AjCuV
dTrnirLKSkEWYmGmf7er4d0yVUfGvx0p9JzMbsZzL/k+tj0iLnvT6cLI5/pZyWX2+pKlfELkpJf6
tJVmrFRO3Sza1MJMPKQ9Ayb9xd8QqspkJqZ2nQs2nYuTcrm9qanQWpl6pWmiqgenP83+9AMAABAA
SURBVGPk0erx93HhfsbRZWZqR323BVYyoaWpVow5hOYmfQci/AWWsj6j5r7WqYlKN3Ql51Ky9f1l
Xj75XdWgTj1r2ob9Yf5tmqi0Tdeq0ffVYtqDpfT26G9RefGypqa2U1HDetCcP028TRMVme3jIwb7
uDl4DHCzM+9+9obgoLX5VOwew6/lWTdafyhdh/r2SUrSeAb59u3Znqi+dPJCq8c4X7uejS7zfOa1
hbdpomLq3M+1tSC74mptey+h9eXZl5sFTda+7Vn6X3U3ghj9iWOA3+MVFnYD+9Tmdp6P/5TXf9+T
JirijRz9lZFy6PQ/v9Cc8s+NqXJTU3n7aukqL5wtbDX1buvuBHjkEHBIj4mNi7uNcKI0r6rlKdtb
r/TFMoClXFNVo3/mRNu7Wk1+rVboZWupzx0s3f29lV9mJ6Wm5lcoffzdbB0Ef/tNyampyoulJh6z
vdsucExs+09ZsW7KCm3JuROJB7/cFP1mgbBxzXgLW6WFoLD/zYpZYbadUgylk77DP82dV78m46Dh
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
wcWTDzY85jls9rTQH2mOL5N62ezEjWWNdxs7riqiXt2xdIKffDAwctaUtJkby0q2Ln1oa8PKx82Z
2NQj1Svq0WnhB1epazKSZmc0rHr49GkRDbt658AxM0ZsXHhAp948Z/xma5nvhMQEVWv71wAA8F9B
Cw6RGLUFOeY2pt4DgxvO8Jv6pOiKsosaWmEoo+csXb9wRHBDI1gX3+DwmChvh1eM3CImTjd3A6nP
3/BBRrnU5jj7xEwZ5tnQiKOiKi/HPH2da2C0b2MYYc53zL2IizJPN8y75xY4bdXSlydYLkyZK7gH
hEdF+RJeAABuh1fg5PnTx8f08bxe5D1s/osvP+DT2gXEzli5fOzAxucrAka8vOq5BL//WECgjJ79
P69O6NNwLKDwjrNZebfAx5e/+Hi4e8Ndz/DfLHlufMj11fN7YN7KhcMCGgqcAhLmrpgf/V8bmwsA
gNZpV1ZRKt1NzhSejrx3oAQAAIA7Tu7X+b1D+kgAgLsSLTgAAAAAAIDwCDgAAAAAAIDwCDgAAAAA
AIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDw
CDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgA
AAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAA
AIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDw
CDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgAAAAAAIDwCDgA
AAAAAIDwCDgAAAAAAIDwOkp3n9yv8yUAAAAAAHAHaVdWUSoBAAAAAACIjC4qAAAAAABAeAQcAAAA
AABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABA
eAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQc
AAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAA
AABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABA
eAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQc
AAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAA
AABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABA
eAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQc
AAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAA
AABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABA
eAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQc
AAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAA
AABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABA
eAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQc
AAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAA
AABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABA
eAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQc
AAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAA
AABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABA
eAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQc
AAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAA
AABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABA
eAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQc
AAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAA
AABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABA
eAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQc
AAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAA
AABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABA
eAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQcAAAAAABAeAQc
AAAAAABAeAQcAAAAAABAeB2lu0y/1xZLAAAAAIA70R8ihk7oGyrBondIH+luQgsOAAAAAAAgvHZl
FaUSAAAAAACAyGjBAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfA
AQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAA
AAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAA
hEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfA
AQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAA
AAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhEfAAQAAAAAAhPf/AQAA//9XcMU9AAAABklE
QVQDANvFhQZ/xMhmAAAAAElFTkSuQmCC
```

## File: `reference/390x844-demo.png`
SHA-256: `b040a275cb8d903b82811333e183322a6ad3bbfa79e64fe659f3a1668706462a`

```base64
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
E7Nu66q5EZ6kHtZVG4VzNq2LZqJhMLQGkDAlS7esieaaTVQ6Vzg3bduWWV6PGnVmR6x5f7XEz6b/
5hMze2qA+RNdmDhdAIr0pPhVdYMXig/hAAAMDUlEQVQaPSpVirtDyZpdfLVs0GJDKQMAFEJ7fesb
a7+qRPSYVV/vepn/nA+2PdlOSpT0F45CjwQ4bgAwPDoqcjZv+kauvGt2Hj1nLox+3vWIUoAkAcAw
0VYr5XfNA4CeU1P/uDoWAttPEpAkABgeDqFLvy5bioCnA4S3AQCgECBJAABQCJAkAAAoBEgSAAAU
AiQJAAAKAZIEAACFAEkCAIBCgCQBAEAhQJIAAKAQIEkAAFAIkCQAACgESBIAABQCJAkAAAoBkgQA
AIWg0MtJiq+WIQAA/rOhiiTBW24BAEDguAEAQClAkgAAoBAgSQAAUAiQJAAAKARIEgAAFAIkCQAA
CgGSBAAAhQBJAgCAQoAkAQBAIUCSAACgEM/ogRJ4fg0AgKHwLCQJnl8DAGCIgOMGAACFAEkCAIBC
gCQBAEAhQJIAAKAQIEkAAFAIkCQAACgESBIAABQCJAkAAAoBkgQAAIUASQIAgEKAJAEAQCFAkgAA
oBCP+9gtPOIPAMAT5FfVDWoEAABADcBxAwCAQoAkAQBAIUCSAACgECBJAABQCJAkAAAoBEgSAAAU
AiQJAAAKAZIEAACFAEkCAIBCgCQBAEAhQJIAAKAQIEkAAFAIkCQAACgESBIAABQCJAkAAAoBkgQA
AIUASQIAgEKAJAEAQCFAkgAAoBAgSQAAUAiQJAAAKARIEgAAFAIkCQAACgGSBAAAhQBJAgCAQoAk
AQBAIUCSAACgECBJAABQCJAkAAAoBEgSAAAUAiQJAAAKAZIEAACFAEkCAIBCgCQBAEAhQJIAAKAQ
IEkAAFAIkCQAACgESBIAABQCJAkAAAoBkgQAAIUASQIAgEKAJAEAQCFAkgAAoBAgSQAAUAiQJAAA
KARIEgAAFAIkCQAACgGSBAAAhQBJAgCAQoAkAQBAIWjuzs4IAACAGoCVBAAAhQBJAgCAQoAkAQBA
IUCSAACgECBJAABQCJAkAAAoBEgSAAAUAiQJAAAKAZIEAACFAEkCAIBCgCQBAEAhQJIAAKAQIEkA
AFAIkCQAACgESBIAABQCJAkAAAoBkgQAAIUASQIAgEKAJAEAQCFAkgAAoBAgSQAAUAiQJAAAKARI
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
oEzQEgAAAABJRU5ErkJggg==
```

## File: `reference/README.md`
SHA-256: `9f3a80d7a77549d674d801ac4a097d87a15b889b81940d46bc8285bc954d7a8b`

```markdown
# One Click, End to End — screenshot references

Headless Chromium 159.0.8154.6 on Linux; Node v26.10.0, npm 11.19.1. CSS pixels, device scale 1, light color scheme, en-US, system fonts.

- `1440x900-hero.png`: top of the page at desktop size.
- `1440x900-scene.png`: desktop scroll scene, p = 0.93.
- `390x844-demo.png`: mobile demo as set by `mobileState` in `tests/behavior.mjs`.

Compare using `npm test` against the production build. The reference capture waits for fonts, decoded images, and painted frames.
```
