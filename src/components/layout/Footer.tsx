import Link from "next/link";
import { Layers } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-paper-300 bg-forest-950 text-paper-200">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-forest-800">
                <Layers className="h-4 w-4 text-signal-500" />
              </div>
              <span className="font-display text-base font-bold tracking-tight text-paper-50">
                FORGEPRESS PRINTWORKS
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-paper-400">
              Six specialist print divisions under one owned platform. Parameter-driven
              configuration, constrained in-browser artwork proofing, automated 300 DPI
              production files, and server-side CSV variable-data merge.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 font-mono text-[11px] text-paper-300">
              <span className="rounded bg-forest-900 px-2.5 py-1">300–600 DPI OUTPUT</span>
              <span className="rounded bg-forest-900 px-2.5 py-1">APPROVAL GATED</span>
              <span className="rounded bg-forest-900 px-2.5 py-1">XERO-READY</span>
            </div>
          </div>

          <div>
            <h4 className="font-mono text-xs font-semibold uppercase tracking-widest text-paper-400">
              Six Divisions
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-paper-300">
              <li><Link href="/configure/custom-vinyl-labels" className="hover:text-white">Labels & Stickers</Link></li>
              <li><Link href="/configure/tyvek-race-bibs" className="hover:text-white">Race & Event Numbers</Link></li>
              <li><Link href="/configure/mtb-handlebar-plate" className="hover:text-white">MTB Boards</Link></li>
              <li><Link href="/configure/custom-rubber-stamp" className="hover:text-white">Stamps</Link></li>
              <li><Link href="/configure/custom-engraved-trophy" className="hover:text-white">Trophies</Link></li>
              <li><Link href="/configure/custom-laser-cut-panel" className="hover:text-white">Laser-Cut Work</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-mono text-xs font-semibold uppercase tracking-widest text-paper-400">
              Platform
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-paper-300">
              <li><Link href="/#calculator" className="hover:text-white">Instant Calculator</Link></li>
              <li><Link href="/gallery" className="hover:text-white">Real-Work Gallery</Link></li>
              <li><Link href="/dashboard" className="hover:text-white">Customer Dashboard</Link></li>
              <li><Link href="/admin" className="hover:text-white">Production Console</Link></li>
              <li><Link href="/login" className="hover:text-white">Sign In / Register</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-forest-800 pt-6 text-xs font-mono text-paper-400 sm:flex-row">
          <span>© 2026 FORGEPRESS PRINTWORKS · TRANSACTIONAL WEB-TO-PRINT</span>
          <span>SEPARATE NEXT.JS FRONTEND · NODE/EXPRESS API · SUPABASE</span>
        </div>
      </div>
    </footer>
  );
}

