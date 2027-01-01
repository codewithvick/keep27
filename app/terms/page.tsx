import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "Simple, fair terms for using keep27.",
};

const UPDATED_DATE = "January 2027";

export default function TermsPage() {
  return (
    <div className="min-h-dvh bg-[#FAFAFA] text-[#111111]">
      <header className="sticky top-0 z-20 border-b border-neutral-200/75 bg-[#FAFAFA]/90 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="keep27 home">
            <BrandMark size={26} />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200/80 bg-white px-3 py-1.5 text-[12.5px] font-medium text-neutral-600 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-neutral-300 hover:text-[#111111]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
            Back
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-neutral-400">
          Updated {UPDATED_DATE}
        </p>
        <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.035em] text-[#111111] sm:text-[40px]">
          Terms of Use
        </h1>
        <p className="mt-3 text-[16px] leading-relaxed text-neutral-600">
          By using keep27, you agree to these straightforward terms.
        </p>

        <div className="k27-card mt-8 space-y-7 rounded-[26px] p-6 sm:p-8">
          <section className="space-y-2">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#111111]">
              1. Your content belongs to you
            </h2>
            <p className="text-[14.5px] leading-relaxed text-neutral-600">
              You retain full ownership of every journal entry, win, goal, and voice note you
              create in keep27. You grant us only the limited permission needed to store, back
              up, and display your content back to you across your devices.
            </p>
          </section>

          <section className="space-y-2 border-t border-neutral-100 pt-6">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#111111]">
              2. Account responsibility
            </h2>
            <p className="text-[14.5px] leading-relaxed text-neutral-600">
              Please keep your sign-in credentials secure and use keep27 lawfully. Do not attempt
              to disrupt the service, abuse storage limits, or access another person&apos;s
              account.
            </p>
          </section>

          <section className="space-y-2 border-t border-neutral-100 pt-6">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#111111]">
              3. Backups &amp; availability
            </h2>
            <p className="text-[14.5px] leading-relaxed text-neutral-600">
              We work hard to keep keep27 fast and reliable, and provide built-in JSON export so
              you can always keep a personal copy of your entries. The service is provided on an
              &ldquo;as is&rdquo; basis without warranties of uninterrupted availability.
            </p>
          </section>

          <section className="space-y-2 border-t border-neutral-100 pt-6">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#111111]">
              4. Updates
            </h2>
            <p className="text-[14.5px] leading-relaxed text-neutral-600">
              If we update these terms or our{" "}
              <Link href="/privacy" className="font-medium text-[#111111] underline underline-offset-4">
                Privacy Policy
              </Link>
              , we will update the date at the top of the page.
            </p>
          </section>
        </div>

        <footer className="mt-10 flex items-center justify-between text-[12.5px] text-neutral-500">
          <span>keep27</span>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="hover:text-[#111111]">
              Privacy Policy
            </Link>
            <Link href="/auth" className="hover:text-[#111111]">
              Sign in
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
