import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import LoginPage from "@/app/(auth)/login/page";
import { LocaleProvider } from "./LocaleProvider";

const { getFrontendConfig } = vi.hoisted(() => ({
  getFrontendConfig: vi.fn(() =>
    Promise.resolve({ AUTH_PROVIDERS: { emailPassword: true, passkeys: false, providers: [] } }),
  ),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/frontend/context", () => ({ getFrontendConfig }));

describe("localized sign-in", () => {
  it("renders Farsi sign-in with the available password method", async () => {
    const html = renderToStaticMarkup(
      <LocaleProvider locale="fa">{await LoginPage({})}</LocaleProvider>,
    );
    expect(html).toContain("ورود به Warpdrive");
    expect(html).toContain("برای باز کردن فضای کاری، اطلاعات حساب خود را وارد کنید.");
    expect(html).toContain("برای ورود به مشکل خورده‌اید؟");
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('name="email"');
    expect(html).not.toContain("Sign in to Warpdrive");
  });

  it("keeps the English authentication shell available", async () => {
    const html = renderToStaticMarkup(
      <LocaleProvider locale="en">{await LoginPage({})}</LocaleProvider>,
    );
    expect(html).toContain("Sign in to Warpdrive");
    expect(html).toContain("Enter your account details to open your workspace.");
    expect(html).toContain("Trouble signing in?");
    expect(html).toContain('dir="ltr"');
  });

  it("keeps recovery reachable when the server cannot preload sign-in methods", async () => {
    getFrontendConfig.mockRejectedValueOnce(new Error("Core unavailable"));
    const html = renderToStaticMarkup(
      <LocaleProvider locale="en">{await LoginPage({})}</LocaleProvider>,
    );
    expect(html).toContain("Sign in to Warpdrive");
    expect(html).toContain('href="/auth/help"');
    expect(html).not.toContain('name="email"');
  });

  it("renders the German authentication shell without an English fallback", async () => {
    const html = renderToStaticMarkup(
      <LocaleProvider locale="de">{await LoginPage({})}</LocaleProvider>,
    );
    expect(html).toContain("Bei Warpdrive anmelden");
    expect(html).toContain("Geben Sie Ihre Anmeldedaten ein, um Ihren Arbeitsbereich zu öffnen.");
    expect(html).toContain("Probleme beim Anmelden?");
    expect(html).toContain('dir="ltr"');
    expect(html).not.toContain("Enter your account details");
  });
});
