# UNDER THE UI — Frontend Developer Portfolio Rebuild Prompt

Restore this finished site in the current empty project directory. Each `## File:` block is authoritative for its path. Write all text verbatim, excluding fences; decode base64 blocks to bytes. Preserve the supplied lockfile, implementation, copy, accessibility attributes, and artwork. Every illustration is local inline SVG or HTML/CSS. There is no asset download or external runtime dependency.

## What you’re rebuilding

Interfaces you can take apart. Follow one query through normalization, matching, and rendering.

The project is an editable sample portfolio. Identity, contact, and project copy live in `src/content.ts`. Scroll moves a deterministic desktop scene; phones, short viewports, and reduced-motion users get a normal-flow transcript and the same working demo.

## Build and verify

1. Extract every file below. If the companion extractor is available, run `python3 tools/rebuild.py portfolios/frontend/website-prompt.md ./rebuilds/frontend` from the repository root, then enter the new directory. The extractor verifies every SHA-256. The prompt can also be used on its own by writing each block.
2. Use Node.js 22+ and npm, then run `npm ci`, `npm run lint`, and `npm run build`.
3. Install the pinned test browser with `npx playwright install chromium` if it is not cached. Run `npm test`; the suite starts a production preview on port 4173 (`PORT` can select a different port for tests). For manual inspection run `npm run preview`.
4. Use the included headless Chromium baselines at device scale 1. For a platform with different system fonts, report visual discrepancies separately; don't regenerate the supplied screenshots as a substitute for checking them.
5. Optional cross-browser verification: install with `npx playwright install firefox webkit`, then run `BROWSER=firefox npm test` and `BROWSER=webkit npm test`. Both configurations run the behavior and layout checks. Screenshot assertions use Chromium only.

## Acceptance checks

- The ordered sections are intro, case study, interactive demo, selected work, and contact. Deep-link `#demo` and verify the Work link skips the scene.
- The browser suite checks 320×568, 390×844, 768×1024, 1440×900, 844×390, and 960×680; it tests live resizing, reduced motion, text and control bounds, and forward/reverse scrubbing.
- The scene check verifies visible states at p = .05, .25, .42, .65, .65, .94, then seeks back to the initial checkpoint. The role-specific behavior and mobile capture setup are executable in `tests/behavior.mjs`.
- Compare the desktop hero, a desktop scene frame, and a mobile demo checkpoint with the included PNGs. Wait for fonts, decoded images, and painted frames. Report actual passes, failures, and unavailable checks.

## Source and reference files

## File: `index.html`
SHA-256: `b381271fb550d5d3f617dee36001bf72c4f58aee116532f3f4dcbae973c01bbd`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#F7F3EA" />
    <meta name="description" content="Follow one query through normalization, matching, and rendering." />
    <title>Under the UI — Frontend Developer</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

## File: `package.json`
SHA-256: `bde72d3c897c306930e2e57f705d9106958e734bfcf2e65d429adb4ad4343050`

```json
{
  "name": "scrolltide-frontend",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=22.0.0"
  },
  "scripts": {
    "dev": "vite --host 127.0.0.1",
    "lint": "tsc --noEmit",
    "build": "vite build",
    "preview": "vite preview --host 127.0.0.1 --port 4173 --strictPort",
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
SHA-256: `63bf97953bde48b133a9d9688d511407debaa43e55bf73be720cb78126a10cf2`

```json
{
  "name": "scrolltide-frontend",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scrolltide-frontend",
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
        "node": ">=22.0.0"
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
SHA-256: `5be0bb7c5accb95caf8950dc012e0d5aedbc7d84232276a1c9b8364254609a2e`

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
  webServer: { command: `npm run preview -- --port ${port}`, url: baseURL, reuseExistingServer: false },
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
SHA-256: `f57a289605f130d53a9581045e84a9f03c260e7d6e7065613f2499e5e5bf124a`

```typescript
// Replace this sample identity and add a real email before publishing.
export const content = {
  "title": "UNDER THE UI",
  "index": "01",
  "role": "Frontend Developer",
  "headline": "Interfaces you can take apart.",
  "name": "Alex Lin",
  "email": "",
  "resume": "",
  "description": "Follow one query through normalization, matching, and rendering.",
  "story": {
    "title": "From input to pixels",
    "intro": "Follow one query through normalization, matching, and rendering.",
    "height": 340,
    "steps": [
      [
        "Input",
        "Type map. The preview holds all six rows while it traces the new input."
      ],
      [
        "Normalize",
        "Trim the edges and lowercase the query."
      ],
      [
        "Match",
        "Test the normalized query against each title."
      ],
      [
        "Render",
        "City Map and Trail Map remain. Results are derived from query and titles."
      ]
    ]
  },
  "demo": [
    "Live search",
    "Try ‘map’, spaces around a query, or a phrase with no matches."
  ],
  "projects": [
    [
      "Reading Shelf",
      "A local library with derived search results.",
      "A small shelf doesn’t need server search."
    ],
    [
      "Component Fieldnotes",
      "An interface kit documented with live samples.",
      "Demonstrates keyboard states, not every production variant."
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
SHA-256: `9286f8af64227d63d31f52eda46ce1abbbe70883a132f8f982808313ab18cece`

```tsx
import { useRef, useState } from 'react';
import { Artboard, Caption, ramp } from './kit';

const titles = ['City Map', 'Route Planner', 'Trail Map', 'Color Lab', 'Focus Timer', 'Type Shelf'];
const search = (input: string) => titles.filter(title => title.toLowerCase().includes(input.trim().toLowerCase()));

export function Art() {
  return <Artboard>
    <rect className="sheet" x="45" y="65" width="285" height="246" />
    <rect className="sheet" x="66" y="89" width="241" height="44" />
    <text x="81" y="117">map_</text>
    {titles.slice(0, 3).map((title, i) => <g key={title}><path className="hairline" d={`M66 ${146 + i * 46}H307`} /><text x="81" y={174 + i * 46}>{title}</text></g>)}
    <path className="mark" d="M307 111h52v127h61m-61-61h61" />
    <circle className="fill" cx="420" cy="177" r="6"/><circle className="fill" cx="420" cy="238" r="6"/>
    <text x="348" y="284">FILTER()</text>
  </Artboard>;
}

export function Scene({ p }: { p: number }) {
  const query = p >= .24 ? 'map' : p >= .18 ? 'ma' : p >= .12 ? 'm' : '';
  const matches = search(query);
  const collapse = ramp(p, .72, .89);
  return <div className="plate"><div className="sheet-ui" style={{ minHeight: 368 }}>
    <p className="label">Specimen / Project index</p><p className="row" data-query>Search: {query || '∅'}</p>
    <ul className="plain-list">{titles.map(title => {
      const muted = p >= .51 && !matches.includes(title);
      return muted && collapse === 1 ? null : <li key={title} className={p >= .51 && !muted ? 'hot' : ''} style={muted ? { opacity: .5 * (1 - collapse), lineHeight: `${1.5 * (1 - collapse)}`, paddingBlock: `${.45 * (1 - collapse)}rem`, clipPath: `inset(0 0 ${collapse * 100}% 0)` } : {}}>{title}</li>;
    })}</ul>{p >= .89 && <strong>2 results</strong>}
  </div><Caption label="Input → State → View" title={p < .29 ? 'Start with the query' : p < .51 ? 'Normalize the input' : p < .89 ? 'Match each title' : 'Render two results'}>
    <svg className="diagram" viewBox="0 0 200 38"><path d="M2 27h52l18-18h125" className="mark" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - ramp(p, .29, .72)}/></svg>
    {p >= .29 && <p><code>query.trim().toLowerCase()</code></p>}{p >= .51 && <p><code>title.toLowerCase().includes(query)</code></p>}
  </Caption></div>;
}

export function Demo() {
  const [query, setQuery] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const found = search(query);
  return <><label htmlFor="search">Search demo projects</label><input ref={field} id="search" type="search" value={query} onChange={event => setQuery(event.target.value)} />
    <div className="row"><p role="status">{found.length} {found.length === 1 ? 'result' : 'results'}</p><button onClick={() => { setQuery(''); field.current?.focus(); }}>Clear</button></div>
    {found.length ? <ul className="plain-list">{found.map(title => <li key={title}>{title}</li>)}</ul> : <p>No projects match your search.</p>}
  </>;
}
```

## File: `src/style.css`
SHA-256: `fdbcd4fd5df5a8630d549b0fbe409447ee3073e6e0be43329f7bc3011acf755b`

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
h1,h2{font-family:var(--display);font-weight:var(--display-weight,500);letter-spacing:-.038em;text-wrap:balance}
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
nav,.actions{display:flex;align-items:center;gap:clamp(.8rem,2vw,1.25rem);flex-wrap:wrap}
nav a{text-decoration:none}
nav a:hover,nav a:focus-visible{text-decoration:underline}
.hero{display:grid;align-items:center;gap:clamp(1.75rem,5vw,5rem);min-height:calc(100svh - 64px);padding-block:clamp(2.75rem,7vh,7rem)}
.hero-copy,.demo-layout>div:first-child,.section-intro,.contact .shell{display:grid;justify-items:start;gap:1.15rem;min-width:0}
.lead,.section-intro>p:not(.label),.demo-layout>div:first-child>p:not(.label){max-width:46ch;font-size:clamp(1rem,1.55vw,1.18rem);color:var(--muted);text-wrap:pretty}
.hero-art{min-width:0;background:var(--board);border:1px solid var(--rule)}
.hero-art figcaption{display:flex;justify-content:space-between;gap:.7rem;border-top:1px solid var(--rule);padding:.75rem 1rem}
.button,button,.actions .text-link{display:inline-flex;align-items:center;justify-content:center;gap:.7em;border:1px solid var(--rule);border-radius:0;background:var(--paper);padding:.68em .95em;text-decoration:none;font-weight:700;cursor:pointer;min-height:44px;text-align:left}
.button:hover:not(:disabled),button:hover:not(:disabled),.actions .text-link:hover{border-color:var(--ink)}
button:disabled{opacity:.65;cursor:default}
.primary{background:var(--ink);border-color:var(--ink);color:var(--paper)}
.primary:hover{background:color-mix(in srgb,var(--ink) 86%,var(--paper));border-color:color-mix(in srgb,var(--ink) 86%,var(--paper))}
.text-link{font-size:.89rem;font-weight:700}
.actions .text-link{font-size:1rem;background:transparent}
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
.plate{align-self:stretch;display:grid;grid-template-columns:minmax(0,1.95fr) minmax(0,1fr);gap:clamp(1.25rem,3.6vw,3.5rem);align-items:center;min-height:0}
.plate>*{min-width:0}
.plate>.sheet-ui{padding:clamp(1.1rem,2.8vw,2.4rem);box-shadow:0 20px 44px -30px color-mix(in srgb,var(--ink) 28%,transparent)}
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
summary:hover{color:var(--accent)}
details p{padding:.5rem 0}
.projects{margin-top:1.6rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr))}
.projects article{display:grid;gap:.65rem;padding:1.2rem 0;border-top:1px solid var(--rule)}
@media(prefers-reduced-motion:no-preference){.button,button,.actions .text-link,nav a,summary{transition:background-color .18s ease,border-color .18s ease,color .18s ease}}
@media(min-width:760px){.hero{grid-template-columns:minmax(0,1.06fr) minmax(0,1fr)}.demo-layout{grid-template-columns:minmax(0,.85fr) minmax(0,1.4fr);gap:clamp(2rem,6vw,6rem)}}
@media(min-width:960px) and (min-height:680px) and (prefers-reduced-motion:no-preference){.scroll-wrap{display:block}}
@media(max-width:759px){.hero{min-height:0}.hero-art{max-width:500px}.caption{padding-left:.7rem}}

:root {
  --paper: #F7F3EA;
  --ink: #191C26;
  --accent: #244BC4;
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
SHA-256: `a385c0f5efa61573adce87979fdf383f0c4c7afec9d38d72ff69495b4ec711d1`

```javascript
import { expect } from '@playwright/test';

const titles = ['City Map', 'Route Planner', 'Trail Map', 'Color Lab', 'Focus Timer', 'Type Shelf'];
const mapTitles = ['City Map', 'Trail Map'];
const sixRows = '.sticky .sheet-ui:has(.plain-list > li:nth-child(6):last-child)';
const noThirdHighlight = '.plain-list:not(:has(> li.hot ~ li.hot ~ li.hot))';

export const frames = [
  [.05, `${sixRows}:not(:has(li.hot)) [data-query]`, 'Search: ∅'],
  [.25, `${sixRows}:not(:has(li.hot)) [data-query]`, 'Search: map'],
  [.42, '.sticky .caption code', 'query.trim().toLowerCase()'],
  [.65, `${sixRows} ${noThirdHighlight} > li.hot:nth-child(1)`, 'City Map'],
  [.65, `${sixRows} ${noThirdHighlight} > li.hot:nth-child(3)`, 'Trail Map'],
  [.94, '.sticky .sheet-ui:has(.plain-list > li:nth-child(2):last-child) > strong', '2 results'],
];
export const heroFrame = .94;

const searchBox = page => page.locator('#demo').getByRole('searchbox', { name: 'Search demo projects', exact: true });
const results = page => page.locator('#demo .plain-list > li');

export async function demo(page, request) {
  const search = searchBox(page);
  const rows = results(page);
  const status = page.locator('#demo').getByRole('status');
  const clear = page.locator('#demo').getByRole('button', { name: 'Clear', exact: true });
  await expect(search).toHaveValue('');
  await expect(status).toHaveText('6 results');
  await expect(rows).toHaveText(titles);

  await search.pressSequentially(' MAP ');
  await expect(search).toHaveValue(' MAP ');
  await expect(status).toHaveText('2 results');
  await expect(rows).toHaveText(mapTitles);

  await search.press('ControlOrMeta+a');
  await search.pressSequentially('zzz');
  await expect(status).toHaveText('0 results');
  await expect(rows).toHaveCount(0);
  await expect(page.locator('#demo').getByText('No projects match your search.', { exact: true })).toBeVisible();

  await clear.focus();
  await clear.press('Space');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');
  await expect(status).toHaveText('6 results');
  await expect(rows).toHaveText(titles);

  await search.pressSequentially(' fOcUs ');
  await expect(status).toHaveText('1 result');
  await expect(rows).toHaveText(['Focus Timer']);

  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('.scroll-wrap').evaluate((wrapper, progress) => {
    const rect = wrapper.getBoundingClientRect();
    const travel = rect.height - wrapper.firstElementChild.getBoundingClientRect().height;
    scrollTo(0, scrollY + rect.top + progress * travel);
  }, heroFrame);
  await expect(page.locator('.sticky [data-query]')).toHaveText('Search: map');
  await expect(page.locator('.sticky .plain-list > li')).toHaveText(mapTitles);
  await page.setViewportSize(viewport);
  await search.scrollIntoViewIfNeeded();
  await expect(search).toHaveValue(' fOcUs ');
  await expect(status).toHaveText('1 result');
  await expect(rows).toHaveText(['Focus Timer']);
}

export async function mobileState(page) {
  await searchBox(page).fill('map');
  await expect(results(page)).toHaveText(mapTitles);
}
```

## File: `reference/1440x900-hero.png`
SHA-256: `6f1de8e3bb949f582cd2e63672765d424b3e1951433e401689629d62f385b25c`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB0BV1QPH8eOAx94o
ghNc4EDcmWjOco/cmqlljlzl+KcNLU1Ls7JtlmZp7pWrTCtHuUUcoCIoxlL2Yz6G/g9S5gDkPh7j
wvfTTR/33nPfvnJ+94yKKQm3BAAAAAAAgJqVFwAAAAAAACpHwAEAAAAAAFSPgAMAAAAAAKgeAQcA
AAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAA
AABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA
1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUI
OAAAAAAAgOoRcAAAAAAAANUruwFHZFzmmHdCQm+lCwPSXlzcr62re9uWr+6PFEUg4eC83vLuXLsv
OaYVAAAAAIAcaU+829l7+uZQgVKsjAYcMt144Z2/T/olj5mvT8ah89841DMryHB17zh0dYBOFCqd
34pRd+9r2OKzCQIAAAAASjNd4PrJnp1m77wXRoTuH+fd1rXflz7/XtbVnf2yR8veMw9Hi+KX4Ldn
2bh+A1rerSG27DRq1LyNx0L1rSNGHprSqfeUPfo/L+2JJZ29J68NKuRKaklVFgOOuISsdONaWJq8
HRaZrjzj0Pkd2XM8Lft2ms/e/YHF9uGxbD/vpyD/I0F7Zra2EgAAAACgfpqq9T2qJgQcD/rn+q42
yCdQZ2EZ5ecXlV310oVc8gvR1Gnnai+KWfS+eeN6Tt/kY+k1eva8rz6dN2tkq6qhe5atv1pGA4bi
VuYCDpluvLQwJDvdyJadcUTGZeb3EFq/XXuuyr+NnZ0sZcLhe3iXf+4NK7TBO5fO7t/9mfrubV09
e/eYtGxn9s7ai18O6SgTPs+RG/3kZ18XvHbsM/LH+v2WKels8mAXlXsdZMYuWzz7pc4ts+6x/6tr
jhVJbxkAAAAAMAiNq5eXQ4zPiRt3Y4KEwBMXRcs+A2pFH78Uc3d7ot+JYFGrlYdDdoVremfvrMb1
3kNmf3k4/J9kIXL/uE69x63Y+MbIAZ7ubXssvfhA4qC9uHJS75ZDlh2MLFAQEXn4q8UbbjR58dPd
378+YUjnrp07D3h+woIV3303qYHm7iP327ZkaPesip5np5dmrr8YmdNjk5ve2BaQVQvU+sx/fs6u
sJhd0/tk1fI6vXtQK7T++7+cPbmHd8esJ9hv+n9PMOs4FzfPm9z57qbOI+d+uT9c679m1NgdQVE+
b/bolFUxnLS/rNUFy1bAkZ1u+F97+EMsM44X3vk7nxmH1nf/vkvyb6cB08cPqCVv3Ni3/WLOoYSM
LeaMm/rN4bPXEjXOdg4ixv/ApqlDJn95NkFYNRj+2phWxiLh5MrF2wL89nyy7EiiMK49de6YgrfF
iDqy6avtV3WWFiIt5uzer974nAE6AAAAAKiHVZ1W9S1CfC+GZF0MjvG7lFi1bbsunsaBJ4LvBgEB
x+UazwZVRfjOeZOnbohuP3ft8UPLp9YKWDZp8uJ7/VbSYn5dsUcz5O39Zw9s/SdxkHQi0mfxpNmr
dIOWfz21vaNG6C/B74BPkIP36CFejg9u0GQdVee3es7QOQc0/eYdOrRp+Uj7Y29PHrfi35pjWszB
bT4uIxftPrT2kyGW+xa9u1ZeCLfyenP1wp7Odj2X7shqp3/g9faybqhL07QcuGT9puP7P53VVvw4
b+Fm/7v1WZmGvDR5vq/T6KWrjh/f9MlYLyuRqHEf8d2KPq4OXvN3H5BHOPFZZ0dRtpShgCMp5XaO
6Ua2a2Fp+cs4oo/tOZzVF6x+p2fbturZqbq8GXR4r09OyZjWf/uPBxKFsOiycO2JAz+dOPzpaBmI
pF39cUPW7lZN+rz5qoelSDy0aPKoecejhHGrSTOHN7EUBefgvXj33sN7ls9va5z18C5dDaGBFAAA
AADVsPBoWUNc8/GLktdvA46H2rXyrO7Wso645BOoFbogH58oO6+WTiL0+JYjiU3Gvj6rcw1HxzoD
Xp0xwCVi356L9ypnrv2mTu3ewFGj0fyTY6TpQg/Pnzx7n8OY5UtHeBX00nJiZFSisUsDN4ecNupu
HNx7UbQd/+bI1lUdq7R+fsqsbhZ+2/b4/ZNwGHsNHj+mc52qjjXa9x3Y3iHm7KXEHO/Dqkn3Mf3a
ebjYO7o06DVpymiX4C1Hshq2RJ7Yvi+0+vC5U4a3rOFoZe/h3Xd45zoFSWtKhzIUcHy2MTq3dCOb
zDjeX31L5C3UZ9eRrGZRTbp39rCy9OjevYnMEMKObzkZ/ui+2ms3QrL+Tvx1znB397aurSavunb3
GNdu3G0JZekxZObUthYiLTEqTVi2GPPm4AYGGUnD0tO7tatGaCwcHSzuPo5wLQEHAAAAANXQVPX0
cNMFHA+Kjgw6Hqip4+ViaeXqVVXr5xOVkDUAh2WdVq72uqiAEOHUuoXTPxV7xzrtPO20oRH/VH+M
7Tw8ne6vYem0FxdPWrjPecryRX09DDeIYc6xgjbcP9LYo61X1X82V/HyrmOVEBGZPbyBsYWji8U/
WzSWjpo0rTYx50qbNiBr0INOWf1cXJsMX3AyRhsq99RFXgvWOtRp5WKIC+SlSEVRZkwaZH8+KMX3
cmpuO9SvoXnzhUp5HkMXcmLvwaisW2c/HO3+4b31iQe3+YR0qlI151LGTbp1a+1ifO9HS9cG/7WE
0v0zGoju7mIQGmPj7MMT4AEAAABQI41Lay+HTcdOBPiJAF2tEW5WQqOp08ph5XHfq1ZHgoXrmKwB
OLKa1hs/UEr+mPbfeIuyZvTAVqvq7VuIY74HDvp7uxmg7byFWy074R8QohVuuXUF0Tx8W5fTllxr
brrwnXOmz9d2W7B0jIdr9aqaiLVjx63KPsaDTw3ZylALDnPT8stfq/pEI7Mct8p045s3q1pbVMjr
ELoIGWTkOKBogu/eg49MBWRVq3Z25KHx7Dt1+tRZ2cvYvl1b1r77+U/w+f7dxSfTZHrnIL+GJ796
Y4UPg2UAAAAAgLCq3srTIuTkgV0nE6u2rJPV3kLj5OFuEXhgz6/+iW4tG1TVCI1DHVnnD7z2b9sH
XYzftRirWtWtcr3Sa99u0qJPuid8NX3eyrMJoqAs3bxbuUUdXvb9wyMW6OQDsqri7pgW4hv8bxUv
IeREsM7BqepjchXju71p/s1odBFnQ4VH9+7tm9SpKp+VNvhsaHZPFo2jaw2rrM47jzwLebW7DEcf
ZWuQUZlxfDbL5dGMw7OeyePTDfnpCjq8xTfro9bk1VX+/keC7i7+W8dn9VJJ8Nly4MZDCYdVk0FT
BzvJT+fx90Z7dx/Vv98w75ZtXVsNnLkn4m6nqZVvfHg1Tdj1XLR83aJOLkL4f/Pu4rxmcr7x1dBu
WQ2Tspcha/zoeAIAAACgdLL3aFlH+O7dEmTRyjO7E4qlW4sausN7fw2z87q7RuPqPbqTxbHPPlh7
ODgyMmDfh0tWBVUfNtgrr5E1NVVaT1+0pHP0Mplx+Bc047BqOWJqP6ez30zuMfLdL9fvP3j42MFt
a94YO2rUZxd1mjq9RrYSB75avN4nJDLcZ9sn8/ckeg0e9JiBP6zs3R1EoH/EP7GIxsndRQSeyBps
VRfps/LtT3aG/bOjY8tBo+tHrH37k7UngiO10X6Ht6/dH6DLSj7qVBXhZ4MSRZlU5qaJNTYq91DG
IdON5a89Pt3IGiN3z56zMt8wrt2lbfV7maDGtVUX96wbZ/fs93v4C2LfdfbSr170buIgoq5dPXvp
htbBo+fIKVM7OWkiDy2bt8lfCJduU2Z1quHWafybfWUUEvHjvE/2hZJbAAAAACjrHOt7uclryQ51
vFz+qX5ZuXq5abLWtKqV3RDCvv2rSxd0Fz/OGd6q3bj5vvajly4a8/i+J7LUoiXe4csmzVtb0IzD
vuu85buWDvSIOrDk7XmjX5oxetGeEJfuU4fUlg+zavc5y2d7hXw/u127gaM+C/Z4demSITUeM4yA
pnrXIV66byY3yZ4mVlel1+w5w8TGUZ2fadlj7iGXQWNaWPy7Z50xS5fO8gxeNX14q1Z9ek5ac/zu
U9G4tBrW2WLn5D5lc5rYcikJjxtWszRKS78zaXHo0fPJ2emGuWmZC3oAAAAAAChNymjAIe5mHCu2
x4zqaUu6AQAAAACA2pXdgAMAAAAAAJQaNF4AAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAA
AABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAA
VI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj
4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgA
AAAAAIDqEXAAAAAAAADVqyjKmJOnfAUAAAAAAKVdi+aeoiwpl5JwSwAAAAAAAKgZXVQAAAAAAIDq
EXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQc
AAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAA
AAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAQAAAAEDtCDgAAAAA
AIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACg
egQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4B
BwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEA
AAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAA
AADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA
9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0C
DgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMA
AAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAA
AACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOHu/h5QAAEABJREFUAAAAAACgegQcAAAA
AABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAA
UD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSP
gAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AA
AAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAA
AACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAA
oHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKge
AQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8AB
AAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAA
AAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAA
QPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9
Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4AD
AAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAA
AAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAA
gOoRcAAAAAAAANUj4AAAAAAAAKpXUQAAAJR5J0/5CgAASpcWzT1FWULAAQAAkKV2vYYCAIDS4url
C6KMoYsKAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAA
qkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOpV
FGWMq3tbUSoE+R8RAAAAAADgLlpwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4B
BwAAAAAAUL0yN4tKToxdOo3/ZG4fL8e0wP0rZ87ZdDbh7lrnVlPnTRnuXcNK6I4tGjfq+6tp+T6g
+8il341MmD9y3q6wXAvldnzLFgOXzB7R3t1eIwK+HDJ5iW+iMIz06xsW/W/Xzf9WVOmwYO6AOkYR
exYuWh2YIVcYmVX28O4+rF/zmubZe2jPblj5zS8BkcLSo+PIqYM8bIyFSLr23dsf7A2v3G3ujFG1
M/786J0vw1vPlcdJP7Xwf6t8k++7Q6M6E96f9pR1yI9vL9px47/Vzk/PeH9ELRH229tvbLlq1mr2
gpFNjPy+eOPzs7VfWvyyp03cqSX/W3VKHsfI1LFKzeb9Bwxr5mScx9PKbf+0HO+3st/XixYdMx06
d2bfGkZpdx9DZLOs+zULO7zojfV+6fd2t2w/862Jjc1EWsSvSxZ9c8NjyvvjnrR54J7Tgo99+fXm
v26kmFVpNuzlIV1qmGWtzH5eWcepaF2lVouefYa1q2WetT7n4yed+/6VJcfjs9ZUdHTz7D54QGd3
q7yeLwAAAAAgJwQcMmjwfnPuIC+rcB9/Y6/OUxeEXh36nk9WxGFV3cNFhAQleLgqrG9aNujZt7b2
8LxjYXlGIjkf39jKoUFVTUxgpL2HlSgEFZ2btvZ0NMq6pyoed//OZufpXcco+NypX1ZFCqsFI+rK
Ovmto+u+2BWQXKWOh7jm98vKFdVnz2xn/+/+N08dDhlY3em/AxtVbd+zi3NUjN/h08GicnNvD0eH
mjXN7m29uybr7iq6NLOXT/iflybe72Cg1qP+o4/T1NooJfKG/96PvxZzZoxyNxOPkcv+D9+vmXP9
ymaHrweEpYgaRsnh1yPTK7rINfcO4+DevplT1o9Gdg2qGOV1h0nXNn/9w183LGvXrxl56fQ3n1vV
lCmP+X3HcTe6fu7c/hXLk83nTG1mlffxzdyatXDU+p0+vfrjZLMF455yzPOuAQAAAACPIOAwdmzZ
qbWjzmfp7FHb7d9cv3SAdyePz32OJ4i0S5tG99jh2nfh1kVeio7o0LJbL4cbO7dfjMpzt1yOnxa6
d17PvXZdFq5a3l0UAiuPTn1GNb4vL8hOGqxrdRk00jM5q5VBQPDNpDQZcET7HQ6IN6rz4rSX2xud
/uCNH3wP+4W29nb5t1zkuWMB/Xr8dxxzpyd79X0y6dp3/qeD0+t0HzSggfn9x6/ZZdCAJuaPPp6E
s4euxLk9nF8Y1e8zd2br9N8+f2NtgO/pkCT3ujkUzc/+j9yvTY26jkb+YYHRSU+YRl6NiBf2T9Ww
uhe4mFVvPWxEcxvxeEk3Tp+8IRw7jpkzuur1NR+884vvH4Hd6/z7wlrX9h72kqc4vfKVj09fvxqd
9m/AkdvxHZt1fbGXXcCqRe/8djMgKp2AAwAAAACUIuAwrlq/hpVIDEmr07WtiIzUCVcnNwfj4wn5
7o/y8PGqt+/bSnNp5RZ/Q3UtMSyt34Ed350zymrR0Lhjl8b3txJJT44KiUwXNo5WxlldUaIDwlOE
Q9Wa1kbGonJNa+EbdS0yPTvgqGhUvZZzfMBBf61nPu82/vqvGzefNcpqUtHi6dYNbLIr8BUd61dN
CzzmG+WdUxkjZ/fGNYwCgrMDl8c3o3lw/1zu1zjrGYm/gkOSkqxCg2OEtYeHw3/xSvKNYz+uuS5/
Nnao076jp0vud5oUFhIpTD3c7M2FmaNbZTPhFxamTXsgOUqWAUqyqOhsbZqv46dpw8JS5ON0MSPd
AAAAAADFCDiMNXev31t59p1VP+GYNk1oLK00Qm+Wrt7DPNMOLjoepG9CUsgyws4cCbt7y1F4tmls
9W8QcPqDyafl39aN+kwd5JnVxCA9JTldCLOKRlnVbdOsSnd8SpJcc7f2bWTt8ZTD4T3HrtVIz9/d
pt889Vv28B+VRbNm/wYcwrp2a5f43X+djs6x0YSxmVlWApCens87yWH/R+/XvLJHFdOD4dfC4isH
RKWYVfFwvr/5SJT/wV/87z4yrUfrPAKO9OTkrJfH6O6rY2ws/8qIi0+5tzn+2Nfjjt295dCs+/1d
cnI5fvDGRc9tlIdz6Tz2uc41CDgAAAAAQDECjjSdDDWEceSe2a1mW4xesaqXLk2rE/qy8Brc3S3q
8OIjEaKEsus8c/bYxo8OaWHn0cgq9Pz1+ChtdoQhjO6GGukZd9OCu2GHkel9XT2s6rSrI1Yd87XO
X/jgcHcw0Uf7mVhXlSHLstPnnJNzKJSWnJyWNfSpmVH+RkF5YP+03O7Xqqa7ndGlm9fDQ8KiKjo2
q2pz38HNmo7+6JV8dVHJuhcRk52lpKXJvyqa3ddSQzi4d+7o4VGjboP6+Tq+WXX3OukBvuExkfnM
cgAAAAAAD2Ka2LTIsBidsHOrZWdpVcXdRSMSwiP17Z9i7NzqWW8Lvz177g5SqirWtbq/NG7q05VF
+LEdp6Oznr+RlYt1RREVcj0+PS355vV4YeTgZHNfMGLt1trTKNTvRkbBquRGNVs3d4wKuJpDwJEe
efVccLqwca5snq9D5XN/I8catWzETd/TfqF3ww69piwxMne0MxMpWWN5iOTIwJvJwrSSo9m9Q1nX
9h7Yq+OTjR9IN/Lg2Lrv1GlDPc1SfHcdCUgSAAAAAAClaMGRFnLikI/Oq/WkRd91N/ZyESF7Dvto
szYY1/IeM7iVu3sdK6Fx6zZiQa2AQ9/v2HUtj5E1jKt6d2stLi4+cCM/AUkux09zadtndKc6bi0t
hMa4/YtTrK75bFmx92xRJCZWdZ7u6nn4B99fDgc361vH3Kn50x6bvji3+uPP/xLX/JJNPTs2dpbV
9Xt5hlnVNs0q7//lZr6OfW8sjKzZTDp2cb839kdFs+oebarvDr47T+096eHHfvz4cMD50HSjml28
qz424Mh1/5zu17xKHWejI77H/IWRu0eVBxqz3BsjI2uWk47eLe4N9pkccnDj5oCsDRUrNfbu3Nje
xs37qerHd/y2cmGYfeSlm6JKh871Hz/tTa7HzxpBpHEf78q+vxzbc7pDg/9mqwEAAAAA5AsBh0i7
tHf+ojpLXu7k5S5CTmycv/R41N18wsql1bDn+1a9u49jk84DmnhpjuzddS33A1nWfnZwA+3heQev
5asBSG7Hd2zZfcyQOndXazw6d/fQ2p3dduBsQlEM6WHs2Lh7azvf345tP+c98wn7Sk+MWSB2rN52
LCC9VreJAwY+4fRAcwRjs5qtG9f45dfg/Bz6v7EwhLPwbO9+XxZgXLmFd63NgQEP7B9//dR5YVbF
vdvgAfkakyK3/R+536ynYO3k4SB8bwhRpW5N6wePc2+MDGGZ7N76vgAixvfw7753bzkm123f2N7Y
vNawmVNt1u7Yfi7apnWfqcM7NMhPO5Ncjy+Z1enYweO39ad+ORyQFTAJAAAAAED+lUtJuCXKElf3
tqJwOHSasW5ug32TJy/xLYr5U4L8jwgAAGAgJ0/51q7XUAAAUFpcvXyhRfP8zntZOjAGh6EYW4nw
fd989WMJnR0WAACoQHxsTExU2br4BACljE6XGvr3dYHiQBcVQ0kLOrB2iQAAANBferouI4MptQBA
xW5nZqamMHFA8aAFBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPXK3BgcTD4CAADKuNiYyOTEBJfq
rgIoctq4mPi4mGo1awugyCVo46MjI2q61RMopWjBAQAAAAAAVI9ZVAAAAMoWExOzChX4JRDFQ2Ni
YmVjJ4DioNGY2Ng5CJRe/NsGAABQtpiamZsKcwEUB42JmVwEUByMNRq5CJRedFEBAAAAAACqR8AB
AAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAACAsiUlOUkbHyuA4qBLTY6PixFAcUjT6eJiowVK
LwIOAACAsiU1NTmBgAPFRJeaqiXgQDHR6VLjYqIESi+miQUAAChE2vjYjIz0fO6cmppyOzMzJvpW
PvcvX76Cja29AAAUppTkpJSUpHzunJGedufOnfyfySUra7uKFambGwAvIgAAQCHS6VLSUlPzubOM
Qu7cvp2SlJjP/StUNBLKAw5bO0e5CKA4WNnYyUUAxcHSylouQrmMjIz8n5lv37kt/8z//lkPzNJG
wBAIOAAAAAqRYyXn/O8cdStcZhxOztUFAKDEUJSMpCQnhYVcd2WYYrEAABAASURBVKnuKlDkGIMD
AAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAypYEbXzkrXABFIekxISbEaEC
KA4pyUkRYX8LlF7MogIAAFC2ZGSkpaWmCKA4ZGak8/FDccnIyEhNSRYovQg4AAAAyhYTE7MKFfgl
EMVDY2JiZWMngOKg0ZjY2DkIlF782wYAAFC2mJqZmwpzARQHjYmZXARQHIw1GrkIlF6MwQEAAAAA
AFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAABlS3p6mo55OlFMMjLS+fihuGRmZjJN
bOnGLCoAlPE9538lIOjqtesBAdfjtQlJScmJcklM1GoT83mEIP8jAgBQfBIT4pMTE1yquwqgyMnP
XnxcTLWatQVQ5JKTEqMjI2q61RMopQg4AOTLGZ/zazfs2PvL76mpOlEAFSty2gGAXDlUqiIAAGpm
ambuVreBQHGgpvGfi/4BCQkJQrmGHvUtLJjNG6XWocPHP/z0m3Pn/YUhZGRkCABAsbK1c5SLAIqD
lY2dXARQHCytrOUiUHoRcPzn/Q8+P/LXKaHc9o0rGjdyF0Cpk5KS8t4HX/7w41ZhOLTgAAAAAFAY
qGkAyNmNG6Fjxs0Mun5DGBQtOAAAAAAUBgIO6O/cef+Dh48JhQY+28upsoNAyRYfn/DChFkGTzcE
LTgAAAAAFA5qGtDfRf8rH336rVCovXdrAo4SLi0tfezE/wUGBQsAAAAAUAkCDgAPW/7NmlNnzgkA
AAAAUI/yAgDuo9UmfvPdegEAKL0StPGRt8IFUBySEhNuRoQKoDikJCdFhP0tUHrRggPAA777YWNC
QpIAAJReGRlpaakpAigOmRnpfPxQXDIyMlJTkgVKLwIOAA9Yv+knAQAo1UxMzCpU4JdAFA+NiYmV
jZ0AioNGY2Jjx2iApRn/tgH4z7Xrf0fcjBIFULWqs52ttaWFeW47VKhAzzgAKGamZuamwlwAxUFj
YiYXARQHY41GLgKlFwEHgP8cPX5a6OWJVs3Gjx3u/WRLAQAAAADFgYADwH+OnfARyj35RPMfVn4s
AAAAAKD4EHAA+M/Vq9eFQuXKlXtrzlQBAAAAAMWKgAPAf+LitUKhunVc69SuJQAAAACgWDHaH4D/
3LyleIRR5yqVBABAVdLT03TM04likpGRzscPxSUzM5NpYks3Ag4A/0hJSblz545QqIoTAQcAqExi
QnzUrXABFIfkxIRbEaECKA7JSYkRYX8LlF50UQHwj7S0DKGchQUTDQJAEdm+Y3dMbKwosJTkpPQ0
nZWNnQCKXGpKSmpqso2tvUCBPdmmdb26tQWAfxFwoCyKio7xv3Q1JiYuXpsYnyVB3oyP1xpVNLK1
tba1kYuVra2NnZ1NHbea1ao5CxS3GzdCo2Jio6NjY2LjomPikhKTU1NTk5KzfkVKSU7VpemMjY1N
TEw0GiP5v0beMja2sbZs0KCuZyMPc3MzUSKdPnMuKjpWfvzi4rTaxMQ4+SHUJiYkJppqjM0tzK0s
LKysreSnsXo1Z0dHe+cqlexsbUSR8z3nH3ErMj5OKx+k/MLIhyj/TEpJyfqayIcnvy+2NvL7UqmS
Y4tmjUVxCwwKvnb97+DgkNi4+NRUXXJyaoou6xOSkppiojGRnwRTUxMzc1MrC3P5sB0d7BzsbR0d
7CtVcpCfHQGowYaNW2UwUamygyiY7PZ65coFCaDI/fvxuyZQMOfO+9vYWBNwKGJmbmFkVE2g9CLg
KCX27vvD95zfrcjomJjYW7ei5RITF2dvZ2tpaW5paSFreq1aNu3SsW1ZHgxShhrHT/icPO174qTv
pSuB+S9Y263mk080e6J1szatmltYlNCq8kNktf/kqXPBN0JCwsJDQiLCwiOuB4fIirTcZGVl4WBn
17BhvY+XzBUlknzwly4HBgRcuxJ4/WrgtStXAiNuKh4Z5H4NPeq616/TqGH91i295Lspik9SUvLp
M+dPnjl3xueCj+8FWQNXVLyKU6XmzRo3bdKoWdNGHvVrly9fKH0MMzMzz124dPKk78kzvvL7IqOX
fBaU8UHL5p5tWjd7sk3z+kX4y9bBQ8d2//LbWV+/q4HXhb6qVatSt7Zr/Xq1ZaZZr65rvbpuAiip
Xhg9eNjgvgJAmfdMn5ECClWQTNXx+zz0Q8BRpN5+96OrgcGKilR1qbJo/v9y23r+wqXtu379aee+
6JgcGqzKlffWH/7z5AcfLZe/tT/Ttf3I4c/Kq68if/7+O2zO3MU5bpJ5ilBu3rsfy8uoQqGxo4e2
824llJNVyvUbf9q642f/y1eFXq5mVbOvr16zRd5+8onmej+SHD03ZppQqFPHtqNGDMht659HT+3c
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
z5p/R6/239eDQ8YVQgMrgzvy18mF738mitsb85ZeupLfYU1jYuMWf/iVAAAAKDBTM3Mn52oCpRcB
R9FSXneKuBn54oSZiYnJopB9qNrODq+9+f6Jk2dFCbB774GVqzfkf38TE41QTmZes+YsDI+4JWBo
P/96UC5Cobg47ZhxM6JjSvpIKNeu//3ytDdKQi6Wkpo6YcrrWm1ifnbetGW3zDgEAAAA8DgEHCVd
VHRsQkKSKHyBQcHy6q5Qm5Xfb9y242dRYrz3wZdn8t2WXr8L/nt++f3X3w4LFI7vvt+oaP+0tPRx
k2dfDw4RJZtMYV6cMKtoTib5ERwcOnXmvPy0l/nt4F8CAAAAyAcGGcV/Nmze1bZNC6Eeso60YNEn
ogB6du/UpLFHQ496TpUdq1d3kRfhwyMig4KCj5/wkSGCHrOTZGRkvDz1jR2bv63kaC8KR8TNSFGW
ODs7NfKo4+FeVy62ttbmZqZmpqZm5qZm8i8Tk5u3omLjJG10dGxUdNyNkLBfDxwOCQkT+jp5+pyP
78X8z5381YofTp7yFSXe4qVfXbv+t9CXe73abdo0b+bVqHo1l8qV7O3tbOW3LzQ83OfsxT+Pnj52
4oxQ7uChY59+sWrKy2Py2CcyKlq/l9ejfu0undu1atHESrIws7CwsLFhl87FAAAQAElEQVSxSkpK
TkxKTrq7xGsTLl8O9Lt81d8/gOFLAQAASgcCDvzn531/3IqMLryaucF9tvw7oa8RQ/tNGDeySuUH
BnaW1Ta5NPSo27tnl1nTJ3zy5XerlHQ5ySar3B998s2i+f8T0JettXWXzt4dnmrTzKth3vP7VK7k
8NDUJ2++NvnsOb+fdu7bsmOvfg0WvvthUz4DjqjomG++Wy8KzMHetnnTxs2aNmrUoL6sh9vYWMuv
YXYlPF6rlfHNGZ8LeucI4m77rPWbfxJ6qe1Wc9rkF7o/3eGh9TVquMilTevmL49//q9jp+Yv+lSP
Gaw//mxl315Py2wxtx1+/+OoUMirScPF7852c81hPHNzczO53PvxXp6bkpJywS/g+Ikzh/88IRMu
AQAAAHUi4FAxRwe7Jo0bODjY2dvbxsbGhYXf/P2g4srA/TIzM38/+NfgAb2EGsg625ZtyuZiyOZU
2XHp+2880apZ3rtZW1vKqnLjBvVmzH5X6bAFW3f8PH3aWLXPvFv0ZK7R7Zmnnu7S3vvJlqIAmjT2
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
CZRezKICAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAIDSL02ni4uNFii9
CDgAAAAAAKWfTpcaFxMlUHoRcAAAAAAAANWrKAAAAAAAKO0srazlIlB60YIDAAAAAACoHgEHAAAA
AABQPQIOAAAAAACgeozBAQAAUBaFh9+M1yYKAIXP1ERTo0ZVAaCQEXAAAACURTa21hYW5gJA4Stf
oYIAUPgIOAAAAMoiUxMTYSIAoOxI0MZHR0bUdKsnUEoxBgcAAAAAAFA9WnAAAAAAAEo/jcbExs5B
oPQi4Ci7LvhdCQuPiIvVxsdr4+IT4uK18dqExMRES0tLG2tLGxvrrD+trW1srKpVrVK3jquAyp0+
cy4qOjZevtdxWm1iYlycfOcT5VtuqjE2tzC3srCwsraytbGuXs3Z0dHeuUolO1sbUchu3AiNiomN
jo6NiY2LjolLSkxOTU1NSk5JSU1NSU7VpemMjY1NTEw0GiP5v0beMjaWH8sGDep6NvIwNzcTAAAA
QL4ZazRyESi9CDjKkNu3b1/0Dzhx0ufUad+Tp87HxMXlv6xTZYdWLZu2bO7ZsnkTN9caAmqQlJR8
+sz5k2fOnfG54ON7ITVVp6h4FadKzZs1btqkUbOmjTzq1y5fvkA92mRmcelyYEDAtSuB168GXrty
JTDiZpQogIYedd3r12nUsH7rll613WoKNZDB0u6fDwQGBt+Kio6Kio2MjI64FSnfpsqVHCwszC0t
zCs5OrTzbtm1czsHezsBAAAAQImyGHDs3ffH1avXFBUxMjYa/+IIYVDrNu6IiopRVKRSJYfBA3oJ
5S5dufrNqvW//35UXr4XepF10R0798lFZIUdjt2e6fjCqMHOTpWEIXR8Zsj14BBFRerVddu7Y7XQ
S0xsXPM2PYVCL70w7LUZE4UayChh89Y9O3fvP3XmnCiA8Ihb8iBykbftbG2eat+6fdvW7b1bW1lZ
PLasTNPke3rl6rWAgKArV69fvhJ47frfmZmZwnAu+F2Ry6atu+Vtz8buvbp37tm9cyVHe2EIz42Z
JhTq1LHtqBEDctv6+8Gj8pXcvvOXHLfevBUll+zb+w4cemPeB61bNu3Vo9PQQX0EAAAAgPwpiwHH
7czMjz79VijUzKtxi2aNhYHExsXPnf9RRkaGolJTJ40RCh06cmLl9xsOHT4uDCfiZuSq1Rt+WLul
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `bb22e4c9da3f398d0c81e4355bf9d773ea7051c744c7d18f38023bac0d53e3e3`

```base64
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
AEgeAQcAAAAAAJA8Ag4AAAAAACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AAAAAAAACS
R8ABAAAAAAAkj4ADAAAAAABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAAAACA5BFw
AAAAAAAAySPgAAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAAIHkEHAAA
AAAAQPIIOAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEgeAQcAAAAA
AJA8Ag4AAAAAACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AAAAAAAACSR8ABAAAAAAAk
j4ADAAAAAABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAAAACA5BFwAAAAAAAAySPg
AAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAAIHkEHAAAAAAAQPIIOAAA
AAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEgeAQcAAAAAAJA8Ag4AAAAA
ACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AAggDxrgAAEABJREFUAAAAAACSR8ABAAAA
AAAkj4ADAAAAAABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAAAACA5BFwAAAAAAAA
ySPgAAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAAIHkEHAAAAAAAQPII
OAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEgeAQcAAAAAAJA8Ag4A
AAAAACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AAAAAAAACSR8ABAAAAAAAkj4ADAAAA
AABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAAAACA5BFwAAAAAAAAySPgAAAAAAAA
kkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAAIHkEHAAAAAAAQPIIOAAAAAAAgOQR
cAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEgeAQcAAAAAAJA8Ag4AAAAAACB5BBwA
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
xQ2vxgAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `bf3e4e1ca56c7474fee3f7763667336a7ba065919c90295c6080effc3918e3fa`

```base64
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
Ix/fAKq1KSh8S1+bqOrV5fbuWFPcs44tbI+fvuTWqS0F05nz1w4ePS02gWINhb+m/jt+3GAaPnfB
82V8ArXHMwBQSVgdSf37dKYiCSVRdAy/gfnfeVM2bNrDfE9zZ05cvnqLW7dh1CVnZdF0x6blfQeP
F53A3tZSV0dr9B8zsrNzjY309+9ciysAACpRlYSEb2+dffY09Le6ubbgYs41K+YyAFC8h/7B+o2a
MN8EvwQAACyCSAIAFmF1WxLbnDqylQGA7wmlJABgEUQSALAIIgkAWASRBAAsgkgCABZBJAEAiyCS
AIBFEEkAwCKIJABgEUQSALDIj/hCyUP/YAYAfn0/4Jc/fkQk/VY/YAIAFYGKGwCwCCIJAFgEkQQA
LIJIAgAWQSQBAIsgkgCARRBJAMAiiCQAYBFEEgCwCCIJAFgEkQQALIJIAgAWqejXbvEtfwCoRFUS
EhIZAAB2QMUNAFgEkQQALIJIAgAWQSQBAIsgkgCARRBJAMAiiCQAYBFEEgCwCCIJAFgEkQQALIJI
AgAWQSQBAIsgkgCARRBJAMAiiCQAYBFEEgCwCCIJAFgEkQQALIJIAgAWQSQBAIsgkgCARRBJAMAi
iCQAYBFEEgCwCCIJAFgEkQQALIJIAgAWQSQBAIsgkgCARRBJAMAiiCQAYBFEEgCwCCIJAFgEkQQA
LIJIAgAWQSQBAIsgkgCARRBJAMAiiCQAYBFEEgCwCCIJAFgEkQQALIJIAgAWQSQBAIsgkgCARRBJ
AMAiiCQAYBFEEgCwCCIJAFgEkQQALCJTW6kaAwDADiglAQCLIJIAgEUQSQDAIogkAGARRBIAsAgi
CQBYBJEEACyCSAIAFkEkAQCLIJIAgEUQSQDAIogkAGARRBIAsAgiCQBYBJEEACyCSAIAFkEkAQCL
IJIAgEUQSQDAIogkAGARRBIAsAgiCQBYBJEEACyCSAIAFkEkAQCLIJIAgEUQSQDAIogkAGARRBIA
sAgiCQBYBJEEACyCSAIAFkEkAQCLIJIAgEUQSQDAIogkAGARRBIAsAgiCQBYBJEEACyCSAIAFkEk
AQCLIJIAgEUQSQDAIogkAGARRBIAsAgiCQBYBJEEACyCSAIAFkEkAQCLIJIAgEUQSQDAIogkAGAR
RBIAsIgMUzFXPG6fPX/t06fPXTu7uLk6C0b6PAjctfdYekaGtqZGExPDwQN6VKtWrYwL3LbzUGZm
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
REFUAwCZsZ7g/X4UiwAAAABJRU5ErkJggg==
```

## File: `reference/README.md`
SHA-256: `3d43ab99cba1489dbd3374a91884d4fad9808d78fa95301dd84904ced7f31cd2`

```markdown
# Under the UI — screenshot references

Headless Chromium 159.0.8154.6 on Linux; Node v22.23.5, npm 12.2.2. CSS pixels, device scale 1, light color scheme, en-US, system fonts.

- `1440x900-hero.png`: top of the page at desktop size.
- `1440x900-scene.png`: desktop scroll scene, p = 0.94.
- `390x844-demo.png`: mobile demo as set by `mobileState` in `tests/behavior.mjs`.

Compare using `npm test` against the production build. The reference capture waits for fonts, decoded images, and painted frames.
```
