# Hobel Cyatra

Hobel Cyatra adalah aplikasi open source yang berfokus kepada usaha yang benar-benar mikro yang bisa di pertimbangkan nano di Indonesia. aplikasi kasir yang tersedia saat ini tidak menyediakan modules yang memungkinkan pengguna mulai dari benar-benar hanya perhitungan sederhana keuangan. 
Project ini tidak akan berhenti sampai sini, akan berkembang seiring waktu seperti modul Multi UoM, timbangan, print barcode, products, print price tag, supply chain seperti pembelian, supplier, pelanggan,

## Development
### Windows
1. Install [Microsoft C++ Build Tools and WebView2](https://v2.tauri.app/start/prerequisites/). Select **Desktop development with C++** with the MSVC x64 tools and Windows SDK. Install the Evergreen WebView2 Runtime if missing.
2. Install [Rust](https://rustup.rs/) with the stable `x86_64-pc-windows-msvc` toolchain. Run `rustup component add rustfmt clippy`.
3. Install [Node.js](https://nodejs.org/) 24 LTS or 26 with npm 11. The project uses the local Tauri CLI. Run the following in the repository root.

```powershell
npm.cmd ci
npm.cmd run dev
```

### Linux
Not priority, development mac os mungkin akan disiapkan kedepannya

### MacOS
Not priority, development mac os mungkin akan disiapkan kedepannya


### Commands
## Development and builds

PowerShell users can use `npm.cmd` for every command if script policy blocks `npm.ps1`. The first build downloads Rust dependencies. Vite serves the frontend at `127.0.0.1:1420` with hot reload. Tauri recompiles Rust changes. Stop development with Ctrl+C.

| Command                                   | Purpose                                                                |
| ----------------------------------------- | ---------------------------------------------------------------------- |
| `npm run dev:web`                         | Theme preview only. The authenticated workflows require Tauri.         |
| `npm run check`                           | Sync SvelteKit types, run Svelte and TypeScript checks, and check Rust |
| `npm run lint`                            | Run ESLint and Clippy with Rust warnings treated as errors             |
| `npm run format` / `npm run format:check` | Apply or check Prettier and rustfmt                                    |
| `npm run test:unit`                       | Run Vitest with jsdom and Rust unit tests                              |
| `npm run test:integration`                | Run Rust workflows against temporary SQLite databases                  |
| `npm test`                                | Run both suites                                                        |
| `npm run build:web`                       | Generate static assets in `build/`                                     |
| `npm run build`                           | Build the Windows executable and Indonesian NSIS installer             |


The release executable is `src-tauri/target/release/hobel-cyatra.exe`. The installer is in `src-tauri/target/release/bundle/nsis/`.