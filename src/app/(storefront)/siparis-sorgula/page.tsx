import type { Metadata } from "next";
import Link from "next/link";
import {
  MailIcon,
  PhoneIcon,
  TruckIcon,
  UserIcon,
  WhatsAppIcon,
} from "@/components/storefront/icons";
import { siteConfig } from "@/config/site.config";
import { storefrontContact } from "@/config/storefront-contact";
import { LookupForm } from "./lookup-form";

export const metadata: Metadata = {
  title: "Sipariş Sorgulama & Kargo Takibi",
  description: `${siteConfig.name} siparişinizin hazırlık ve kargo durumunu anında sorgulayın.`,
  robots: { index: false },
};

export default function OrderLookupPage() {
  const whatsappHref = `https://wa.me/${storefrontContact.phoneTel.replace(/\D/g, "")}?text=${encodeURIComponent(
    "Merhaba, siparişimin durumu hakkında bilgi almak istiyorum.",
  )}`;

  return (
    <div className="mx-auto w-full max-w-6xl py-6 sm:py-10">
      <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Sol Kolon: Başlık, Bilgilendirme ve Destek */}
        <div className="flex flex-col gap-8 lg:col-span-7">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/8 px-3 py-1 text-xs font-bold text-primary">
              <TruckIcon width={14} height={14} />
              Anlık Kargo Takibi
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Sipariş Sorgulama &amp; Kargo Takibi
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Üye olmadan verdiğiniz siparişinizin hazırlık aşamasını, kargo
              takip numarasını ve teslimat durumunu sağdaki formdan anında
              sorgulayabilirsiniz.
            </p>
          </div>

          {/* Sipariş Bilgileri Nerede? */}
          <div className="flex flex-col gap-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Sipariş Bilgilerinizi Nerede Bulabilirsiniz?
            </h2>

            <div className="grid gap-3 sm:grid-cols-1">
              <div className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/70 bg-white text-primary">
                  <MailIcon width={17} height={17} />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Onay E-Postanızda
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    Sipariş verdiğinizde iletilen onay e-postasının konu
                    başlığında ve sipariş özeti bölümünde yer alır.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/70 bg-white text-primary">
                  <TruckIcon width={17} height={17} />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Kargo SMS Bildiriminde
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    Paketiniz yola çıktığında telefonunuza gönderilen SMS içinde
                    kargo takip kodu ile birlikte belirtilir.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/70 bg-white text-primary">
                  <UserIcon width={17} height={17} />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Hesabım Sayfasında
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    Kayıtlı bir hesabınız varsa{" "}
                    <Link
                      href="/hesabim"
                      className="font-semibold text-primary underline underline-offset-2 hover:opacity-80"
                    >
                      Siparişlerim
                    </Link>{" "}
                    sekmesinden tüm geçmişinizi tek tıkla görebilirsiniz.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Yardım & Destek */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-slate-900">
                Sipariş bilgilerinize ulaşamadınız mı?
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Destek ekibimiz siparişinizi bulmanızda yardımcı olur.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`tel:${storefrontContact.phoneTel}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                <PhoneIcon width={14} height={14} className="text-slate-400" />
                <span>{storefrontContact.phone}</span>
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#25d366] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#20ba5a]"
              >
                <WhatsAppIcon width={15} height={15} />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        </div>

        {/* Sağ Kolon: Sorgulama Formu */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-6">
              <h2 className="text-lg font-bold text-slate-900">
                Siparişinizi Sorgulayın
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Sipariş numaranız ve siparişte kullandığınız e-posta adresinizi
                girin.
              </p>
            </div>
            <LookupForm />
          </div>
        </div>
      </div>
    </div>
  );
}
