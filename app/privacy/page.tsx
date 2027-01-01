import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How keep27 handles your journal entries, voice notes, goals, and personal data.",
};

const UPDATED_DATE = "January 2027";

export default function PrivacyPage() {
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
        <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200/80 bg-white px-3 py-1 text-[12px] font-medium text-neutral-600">
          <Lock className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
          Privacy first · Updated {UPDATED_DATE}
        </div>

        <h1 className="mt-4 text-[32px] font-semibold tracking-[-0.035em] text-[#111111] sm:text-[40px]">
          Privacy Policy
        </h1>
        <p className="mt-3 text-[16px] leading-relaxed text-neutral-600">
          A journal only works when it feels completely private. Here is a plain-English summary
          of what keep27 stores, why we store it, and how you stay in full control.
        </p>

        <div className="k27-card mt-8 space-y-8 rounded-[26px] p-6 sm:p-8">
          <section className="space-y-2.5">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#111111]">
              1. What stays yours
            </h2>
            <p className="text-[14.5px] leading-relaxed text-neutral-600">
              Everything you write or record in keep27—your daily wins, written reflections,
              voice notes, moods, goals, and custom tags—belongs solely to you. We never sell
              your data, never serve ads, and never use your journal entries to train AI models.
            </p>
          </section>

          <section className="space-y-2.5 border-t border-neutral-100 pt-6">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#111111]">
              2. Information we collect
            </h2>
            <ul className="space-y-2 pl-4 text-[14.5px] leading-relaxed text-neutral-600 list-disc">
              <li>
                <strong className="font-medium text-[#111111]">Account details:</strong> Your
                email address, display name, and chosen avatar seed so you can sign in and access
                your journal across devices.
              </li>
              <li>
                <strong className="font-medium text-[#111111]">Journal &amp; goal content:</strong>{" "}
                Entries, achievements, tags, mood/energy check-ins, and goal progress that you
                choose to save.
              </li>
              <li>
                <strong className="font-medium text-[#111111]">Voice recordings:</strong> Audio
                clips you explicitly record inside keep27, stored privately and linked only to
                your account. Microphone access is only requested when you press Record.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5 border-t border-neutral-100 pt-6">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#111111]">
              3. How your data is stored &amp; protected
            </h2>
            <p className="text-[14.5px] leading-relaxed text-neutral-600">
              Your account authentication and written records are protected with per-user access
              rules so no other user can read or modify your pages. Voice recordings are kept in
              private authenticated file storage and cached locally on your device so playback
              remains fast even with poor signal. All traffic uses HTTPS encryption in transit.
            </p>
          </section>

          <section className="space-y-2.5 border-t border-neutral-100 pt-6">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#111111]">
              4. Third-party services
            </h2>
            <p className="text-[14.5px] leading-relaxed text-neutral-600">
              keep27 uses a minimal set of trusted infrastructure partners strictly to run the
              service: Google Firebase (authentication and database), Vercel (hosting and private
              voice-note storage), and DiceBear (generating your illustrated profile avatar from
              your chosen seed word—no personal email is sent to DiceBear).
            </p>
          </section>

          <section className="space-y-2.5 border-t border-neutral-100 pt-6">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#111111]">
              5. Export &amp; deletion
            </h2>
            <p className="text-[14.5px] leading-relaxed text-neutral-600">
              You can export your complete journal, wins, and goals as a JSON file at any time
              from <strong className="font-medium text-[#111111]">Profile &amp; Settings</strong>.
              Deleting an entry, goal, or voice recording removes it from your device and from
              our servers. To request complete account deletion, reach out via the contact email
              below.
            </p>
          </section>

          <section className="space-y-2.5 border-t border-neutral-100 pt-6">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#111111]">
              6. Contact
            </h2>
            <p className="text-[14.5px] leading-relaxed text-neutral-600">
              Questions or privacy requests? Email{" "}
              <a
                href="mailto:privacy@keep27.app"
                className="font-medium text-[#111111] underline underline-offset-4"
              >
                privacy@keep27.app
              </a>
              .
            </p>
          </section>
        </div>

        <footer className="mt-10 flex items-center justify-between text-[12.5px] text-neutral-500">
          <span>keep27</span>
          <div className="flex items-center gap-5">
            <Link href="/terms" className="hover:text-[#111111]">
              Terms of Use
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
