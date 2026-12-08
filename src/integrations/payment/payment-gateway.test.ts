import { describe, expect, it, vi } from "vitest";
import { PaymentGateway } from "./payment-gateway";
import type { PaymentMode } from "./payment-mode";
import type { PaymentProvider } from "./payment-provider";

function fakeProvider(name: string): PaymentProvider & {
  initiate: ReturnType<typeof vi.fn>;
  verifyCallback: ReturnType<typeof vi.fn>;
  refund: ReturnType<typeof vi.fn>;
} {
  return {
    name,
    initiate: vi.fn(async () => ({
      token: name,
      paymentUrl: `https://${name}/pay`,
      mode: "redirect" as const,
    })),
    verifyCallback: vi.fn(() => ({
      merchantOid: "S1",
      status: "success" as const,
      amount: "10.00",
      failureReason: null,
    })),
    refund: vi.fn(async () => ({ providerRef: name })),
  };
}

const REQUEST = {
  merchantOid: "S1",
  amount: "10.00",
  currency: "TRY",
  email: "a@b.c",
  customerName: "A B",
  customerPhone: "1",
  customerAddress: "x",
  customerIp: "1.1.1.1",
  description: "d",
  okUrl: "https://ok",
  failUrl: "https://fail",
};

function setup(options: {
  mode: PaymentMode;
  paytrConfigured?: boolean;
  recorded?: string | null;
}) {
  const paytr = fakeProvider("paytr");
  const sandboxFlags: boolean[] = [];
  const gateway = new PaymentGateway({
    getMode: async () => options.mode,
    providerOf: async () => options.recorded ?? null,
    paytr: (sandbox) => {
      sandboxFlags.push(sandbox);
      return options.paytrConfigured === false ? null : paytr;
    },
  });
  return { gateway, paytr, sandboxFlags };
}

describe("PaymentGateway.initiate", () => {
  it("canlı modda PayTR'yi gerçek (sandbox olmayan) ayarla çağırır", async () => {
    const { gateway, paytr, sandboxFlags } = setup({ mode: "LIVE" });
    await gateway.initiate(REQUEST);
    expect(paytr.initiate).toHaveBeenCalledTimes(1);
    expect(sandboxFlags).toEqual([false]);
  });

  it("test modunda PayTR'yi sandbox ile çağırır", async () => {
    const { gateway, sandboxFlags } = setup({ mode: "PAYTR_TEST" });
    await gateway.initiate(REQUEST);
    expect(sandboxFlags).toEqual([true]);
  });

  it.each(["LIVE", "PAYTR_TEST"] as const)(
    "%s modunda PayTR anahtarı yoksa kart ödemesi kapanır (sahte ödemeye düşmez)",
    async (mode) => {
      const { gateway } = setup({ mode, paytrConfigured: false });
      await expect(gateway.initiate(REQUEST)).rejects.toThrow(/kullanılamıyor/);
    },
  );
});

describe("PaymentGateway.verifyCallback", () => {
  const payload = { merchant_oid: "S1", status: "success" };

  it("PayTR bildirimini PayTR ile doğrular", async () => {
    const { gateway, paytr } = setup({ mode: "PAYTR_TEST", recorded: "paytr" });
    await gateway.verifyCallback(payload);
    expect(paytr.verifyCallback).toHaveBeenCalledTimes(1);
  });

  it("eski sahte (dev) ödemenin bildirimi hiçbir modda kabul edilmez", async () => {
    for (const mode of ["LIVE", "PAYTR_TEST"] as const) {
      const { gateway, paytr } = setup({ mode, recorded: "dev" });
      await expect(gateway.verifyCallback(payload)).rejects.toThrow(/desteklenmiyor/);
      expect(paytr.verifyCallback).not.toHaveBeenCalled();
    }
  });

  it("PayTR bildirimi anahtar yokken reddedilir", async () => {
    const { gateway } = setup({
      mode: "LIVE",
      recorded: "paytr",
      paytrConfigured: false,
    });
    await expect(gateway.verifyCallback(payload)).rejects.toThrow(/yapılandırılmamış/);
  });
});

describe("PaymentGateway.refund", () => {
  it("PayTR ödemesinin iadesi PayTR'ye gider", async () => {
    const { gateway, paytr } = setup({ mode: "PAYTR_TEST", recorded: "paytr" });
    await gateway.refund({ merchantOid: "S1", amount: "5.00" });
    expect(paytr.refund).toHaveBeenCalledTimes(1);
  });

  it("eski sahte (dev) ödemenin iadesi sağlayıcıya gitmez, yalnızca kaydedilir", async () => {
    const { gateway, paytr } = setup({ mode: "LIVE", recorded: "dev" });
    await expect(
      gateway.refund({ merchantOid: "S1", amount: "5.00" }),
    ).resolves.toEqual({ providerRef: "dev-S1" });
    expect(paytr.refund).not.toHaveBeenCalled();
  });

  it("PayTR ödemesi anahtar yokken iade edilemez", async () => {
    const { gateway } = setup({ mode: "LIVE", recorded: "paytr", paytrConfigured: false });
    await expect(gateway.refund({ merchantOid: "S1", amount: "5.00" })).rejects.toThrow(
      /iade yapılamıyor/,
    );
  });
});
