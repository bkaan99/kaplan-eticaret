import { describe, expect, it, vi } from "vitest";
import { sendQueuedEmail, smtpConfigFrom } from "./queue-email";

const env = {
  SMTP_HOST: "mail.example.test",
  SMTP_PORT: "465",
  SMTP_USER: "gonderen@example.test",
  SMTP_PASSWORD: "test-only",
  MAIL_FROM: "Mağaza <gonderen@example.test>",
};
const message = {
  to: "alici@example.test",
  subject: "Konu",
  html: "<p>x</p>",
  text: "x",
};

describe("smtpConfigFrom", () => {
  it("eksiksiz ayarı okur", () => {
    expect(smtpConfigFrom(env)).toMatchObject({
      host: "mail.example.test",
      port: 465,
    });
  });

  it.each([
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_USER",
    "SMTP_PASSWORD",
    "MAIL_FROM",
  ] as const)("%s eksikse null döner", (key) => {
    expect(smtpConfigFrom({ ...env, [key]: "" })).toBeNull();
  });
});

describe("sendQueuedEmail", () => {
  it("e-postayı gönderir", async () => {
    const send = vi.fn(async () => {});
    await expect(sendQueuedEmail(env, message, () => ({ send }))).resolves.toBe(
      "sent",
    );
    expect(send).toHaveBeenCalledWith(message);
  });

  it("ayar eksikse göndermeden atlar", async () => {
    const send = vi.fn(async () => {});
    await expect(
      sendQueuedEmail({ ...env, SMTP_PASSWORD: undefined }, message, () => ({
        send,
      })),
    ).resolves.toBe("skipped");
    expect(send).not.toHaveBeenCalled();
  });

  it("gönderim hatasını fırlatır (kuyruk yeniden denesin)", async () => {
    const send = vi.fn(async () => {
      throw new Error("535 kimlik doğrulama");
    });
    await expect(
      sendQueuedEmail(env, message, () => ({ send })),
    ).rejects.toThrow("535");
  });
});
