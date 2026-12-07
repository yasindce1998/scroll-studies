# UNDER THE UI — Frontend Developer Portfolio Rebuild Prompt

Restore this finished site in the current empty project directory. Each `## File:` block is authoritative for its path. Write all text verbatim, excluding fences; decode base64 blocks to bytes. Preserve the supplied lockfile, implementation, copy, accessibility attributes, and artwork. Every illustration is local inline SVG or HTML/CSS. There is no asset download or external runtime dependency.

## What you’re rebuilding

Interfaces you can take apart. Follow one query through normalization, matching, and rendering.

The project is an editable sample portfolio. Identity, contact, and project copy live in `src/content.ts`. Scroll moves a deterministic desktop scene; phones, short viewports, and reduced-motion users get a normal-flow transcript and the same working demo.

## Build and verify

1. Extract every file below. If the companion extractor is available, run `python3 tools/rebuild.py portfolios/frontend/website-prompt.md ./rebuilds/frontend` from the repository root, then enter the new directory. The extractor verifies every SHA-256. The prompt can also be used on its own by writing each block.
2. Use Node.js 26.10.0 and npm 11.19.1, then run `npm ci`, `npm run lint`, and `npm run build`.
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
SHA-256: `d985e6fff9c01d3c54c25bca59c8ab75d98d62ecfae1f1fdf3a18332e34d1183`

```json
{
  "name": "scrolltide-frontend",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=26.10.0"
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
SHA-256: `075a539ad71be42446257175c7b846755ab0f2a08b8475f329bdc87757872477`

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
SHA-256: `7303ec8691297676dcba33172ed82e1d463cbc67e8052d13c397bcc701bab1b1`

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
SHA-256: `eb935dd0886d1f8f5affe25fa32366478e33c6e8f76e6a338e9bffb7f0de8f57`

```base64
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
EXAAAAAAAADFI+AAAAAAAACKR8ABAIAAAACA0hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+A
AwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAA
AAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAA
AIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACg
eAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4B
BwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEA
AAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAA
AADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA
8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAA6Jsn1wAAEABJREFUAAAAFI+AAwAAAAAA
KB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpH
wAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAA
AAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAA
AABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAA
UDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSP
gAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AA
AAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAA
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
tj6dNA4lSScTcuv9zFFD4t7PP47QevYf+2x5VaPGmX8jfbnqocn2ZPaJcGMOGPZkv6vpRtncTK8z
NsEjh5SlGxK1JkTjKPLjYtMLa5mxcOo7rN+VtFHhFhgibUJafGLZyhSei47Jkub6SFh5tmjpHTYw
uAG9eyktVRWuiJZOnUPcFXkJJy5UuFjV9o3WZ8dEJBiEW9ijwVcarSjcQh4J86EGB24sqeAt3fOs
+qNcKlpIw6VX1Z/y0m9iabh5ldKC9Hu9bJKqZQypnGCcpFXlgtltt12e5I5qirilS2lVzT88Vyap
EsoojUtp1cqixkmqFLGkooVxEosal1K17Cf96C/7qJpJLFTS8KoFCWmIcZJallKlICEt9xpLqVIo
kraupklqPso1TiLt+dKltKoyyZUT47YqJ0bZUqqUCaXz4cqJUe9zqdoibrVH2WSSqmld9aefuHou
VT39rnliVDmXGnCUy84li2qPctlSqp5L9T79ajmXWtV0LtV2YlR/lMtPv+qOcv0vMq1alS6lXheZ
sitG5UlquciUnUvVBka37kWmdHjVeLGW06+VRUMvMjzh4gZoyZ2MXmlGXoE2NT5H+lnv6VmhEwpL
V3dHEZublJErvFtfY8ZFdZiD2rO9uyIiLiZJO9hTJMZmCIeQzgF+eaqDp89k5PZU58YnZEq3pgOc
LRu+iDIWbp52V8dRqmxtLYzVGHVSsKLQZ51NzROGvG2v/GNblUVY5OZK5QFVNYtOkxZt7+dpetFR
ufk4qUSGqIciYxscUXRo5cxDVT9U5RhX8PJ6W3v52lfcD2q/0E6O4fuOhic+HqCxvJyVmPmFBLo2
6BJh6+lke3VChY2LWiFyCgsrNFyw9XU3Gafouk8SI31WSppOqNr6uZlsntLG3ctBRF+oNG5tx7Hm
JdR+9BOko69o6+9qepAtnTUuFrsvZMRl6e5zvPKBg3d1NYks3FxNZq5Q2xqryDi52lxdH4WtWtoy
XV75ntSlRh3ctudoTHJGZp5JSxNFtjRK6/ocu9yTm99eHyfaD5/8hL/JzmuU+TfOl0vUQ1PtycLs
uAtSoBaocagtB1Q4eJmeEgobe5VC5OqKDLVMo7LzM51n2SbotKXfYkNumrTTzDyNlwiTKVy83RSR
9c2C9Lln92/fd+hkSmJW6SXissoXq9q+0YacuKwS4eDuZWMa8dj5earFOYMAWpI/cjJ1BfmVGiAA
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
AAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAA
AAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAA
yB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJH
wAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAA
AAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAA
AABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAA
kD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSP
gAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AA
AAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAA
AACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAA
IHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMge
AQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8AB
AAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAA
AAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAA
QPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9
Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4AD
AAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAA
AAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAA
gOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7
BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEH
AAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAA
AAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAA
ANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2
CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADI3v8DAAD//ynlyGcA
AAAGSURBVAMAERdydXrIcKYAAAAASUVORK5CYII=
```

## File: `reference/1440x900-scene.png`
SHA-256: `0b2f256a51202a4ac88682b86689f201f434def4b1fe36fe0f797d793d73ea98`

```base64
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
ABA9Ag4AAAAAACB6BBwAAAAAAED0CDgAAAAAAIDoEXAAAAAAAADRI+AAAAAAAACiR8ABAAAAAABE
j4ADAAAAAACIHgEHAAAAAAAQPQIOAAAAAAAgegQcAAAAAABA9Ag4AAAAAACA6BFwAAAAAAAA0SPg
AAAAAAAAokfAAQAAAAAARI+AAwAAAAAAiB4BBwAAAAAAED0CDgAAAAAAIHoEHAAAAAAAQPQIOAAA
AAAAgOgRcAAAAAAAANEj4AAAAAAAAKJHwAEAAAAAAESPgAMAAAAAAIgeAQcAAAAAABA9Ag4AAAAA
ACB6BBwAAAAAAED0CDgAAAAAAIDoEXAAAAAAAADRI+AAAAAAAACiR8ABAAAAAABEj4ADAAAAAACI
HgEHAAAAAAAQPQIOAAAAAAAgegQcAAAAAABA9Ag4AAAAAACA6BFwAAAAAAAA0SPgAAAAAAAAokfA
AQAAAAAARI+AAwAAAAAAiB4BBwAAAAAAED0CDgAAAAAAIHoEHAAAAAAAQPQIOAAAAAAAgOgRcAAA
AAAAANEj4AAAAAAAAKJHwAEAAAAAAESPgAMAAAAAAIgeAQcAAAAAABA9Ag4AAAAAACB6BBwAAAAA
AED0CDgAAAAAAIDoEXAAAAAAAADRI+AAAAAAAACiR8ABurn/uQAAEABJREFUAAAAAABEj4ADAAAA
AACIHgEHAAAAAAAQPQIOAAAAAAAgegQcAAAAAABA9Ag4AAAAAACA6BFwAAAAAAAA0SPgAAAAAAAA
okfAAQAAAAAARI+AAwAAAAAAiB4BBwAAAAAAED0CDgAAAAAAIHoEHAAAAAAAQPQIOAAAAAAAgOgR
cAAAAAAAANEj4AAAAAAAAKJHwAEAAAAAAESPgAMAAAAAAIgeAQcAAAAAABA9Ag4AAAAAACB6BBwA
AAAAAED0CDgAAAAAAIDoEXAAAAAAAADRI+AAAAAAAACiR8ABAAAAAABEj4ADAAAAAACIHgEHAAAA
AAAQPQIOAAAAAAAgegQcAAAAAABA9Ag4AAAAAACA6BFwAAAAAAAA0SPgAAAAAAAAokfAAQAAAAAA
RI+AAwAAAAAAiB4BBwAAAAAAED0CDgAAAAAAIHoEHAAAAAAAQPQIOAAAAAAAgOgRcAAAAAAAANEj
4AAAAAAAAKJHwAEAAAAAAESPgAMAAAAAAIgeAQcAAAAAABA9Ag4AAAAAACB6BBwAAAAAAED0CDgA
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
AABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `e1a5d259ec36940bdea2b30e14817ac98d89d377098538370a1d6bc13ff1e57f`

```base64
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
fVNNzVrs8L37wdt2HGI4Q1uzlq21JQMc8+Jlwup1Ozh7Q/aKudDtiZOXrJs2fvs25ewFj8EDujM/
g4bGhvt2/sv85HZvW8VwVdfO7enBAJRFBZSSHgSHPYuJ7ejm0rWza+CD0DJVE4IfRvQbMp4qUw4t
u44ZNzPp1RvxZ339AvsOHmfTvBM9+/uUeV7e99jxO/ccoVJo81bd6YUDhv5+x8efKbsiayVU9/nl
1z8b27h26/OL+E0Z2dL4TS+f7n1H07MLl6wpeTXYGhP9SwVm+xZdOnUfds3ztnSNkp6lCqP0utFs
h46aLPqTtgBVeKkQyv45Zcainv3zXyWqwixatp5K48nv3tFS6NGibW/Ry7Oyc9Zu2OnqPpBWdfHy
9SXcB/j9+wyqvdLiaIVpbjk52RIT3L57v/eAX+n9NnMWfiLv3qWKXkgLpQ3y56ylzu16Uy0++e07
8Ypbx65Dx038S3xWQQ/D6SVXrnmxf8bFxY/+bQZtZJo5fSUiHkeJT7x+0+5W7fvQ12DW3BUSXxIJ
guS39Om07TDA3NqVttKKVVvYm7+zduw+TGtCT7m49fvn362fPn1ix799l7Jq7faBw/6gpdNWolWl
2o3oVUV++h8+ZC1Y/G/bjgMaWbXt3mcULYjGiF4Sn/hqxpxlto6daLMfPX6+uLWV/p6UvJ7k6nXv
QcP/oA3b0rXXxGkL6LXsePrEaT3FZ05z3rXvmMQSPa570ctpgJbFflVinseVMNvvrwJKSWfOXZGT
k+vo1irjfebKNdtOnr4s451mwx896Tv4NzvbJovnT3v3LuXAodM9+4+9cnaPkpKwMkXbbuz4We3b
tuw91V2pmqKf34Ogh2Et8m48GRL22NjYsGsXtzdvBN6379OmPHNsu3mjhkz5BAQ9jHj8hEp5XTu3
O3z07JCRE8+d2Fm/nh77bPr79wuXrl00b0oD4/psk1mpqzF30erxY4b8u3xubFy8mYmRnp7OkePn
RBPExydSyC5d8Kf0mtjYNFm5emtOTg6Px3sU+YR2MwUF+fsBwY7NhDf79fUL6tKxrcRLBvbtmpKS
4nHNa8v6pfSnPI8neuqPKfPsbZtMmTiKanaUX2o1q4/9ZVCRW2D8pLmU0b8M71fPoO71G3fOnCtU
Db989davE2a5tGq+aO7UtPT0bTsP0SY6dXSb6KYs23cdat/W+fjBzQkJr1SUq4m/trN723/X76Dt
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
```

## File: `reference/README.md`
SHA-256: `4784a8dd9fc24cade165d0a0adac4435896ef804ec0a1ceaacbfd9f9c289a82d`

```markdown
# Under the UI — screenshot references

Headless Chromium 159.0.8154.6 on Linux; Node v26.10.0, npm 11.19.1. CSS pixels, device scale 1, light color scheme, en-US, system fonts.

- `1440x900-hero.png`: top of the page at desktop size.
- `1440x900-scene.png`: desktop scroll scene, p = 0.94.
- `390x844-demo.png`: mobile demo as set by `mobileState` in `tests/behavior.mjs`.

Compare using `npm test` against the production build. The reference capture waits for fonts, decoded images, and painted frames.
```
