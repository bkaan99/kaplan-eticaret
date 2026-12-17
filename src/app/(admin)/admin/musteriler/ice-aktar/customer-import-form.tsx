"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { runCustomerImportAction, type CustomerImportState } from "./actions";

const initial: CustomerImportState = { kind: "idle" };

export function CustomerImportForm() {
  const [state, action, pending] = useActionState(
    runCustomerImportAction,
    initial,
  );

  return (
    <div className="flex flex-col gap-6">
      <form
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          // `action={...}` React 19'da gönderimden sonra formu sıfırlar; önizlemeden
          // sonra dosyayı yeniden seçmek gerekmesin diye form elle gönderilir.
          event.preventDefault();
          const submitter = (event.nativeEvent as SubmitEvent)
            .submitter as HTMLButtonElement | null;
          const data = new FormData(event.currentTarget, submitter);
          startTransition(() => action(data));
        }}
        className="flex flex-col gap-4"
      >
        <label className="flex flex-col gap-1 text-sm">
          <span>Müşteri listesi (CSV veya TXT, en fazla 2 MB)</span>
          <input
            type="file"
            name="file"
            accept=".csv,.txt,.tsv,text/csv,text/plain"
            required
            className="text-sm"
          />
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            name="skipSuspicious"
            defaultChecked
            className="mt-0.5 h-4 w-4"
          />
          <span>
            Bot / spam kayıtlarına benzeyenleri atla{" "}
            <span className="text-muted-foreground">
              (ör. “RalphNer RalphNerBF” gibi adlar; ön izlemede listelenir)
            </span>
          </span>
        </label>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button
            type="submit"
            name="intent"
            value="preview"
            variant="outline"
            className="w-full sm:w-auto"
            disabled={pending}
          >
            Önizle (kaydetme)
          </Button>
          <Button
            type="submit"
            name="intent"
            value="apply"
            className="w-full sm:w-auto"
            disabled={pending}
          >
            {pending ? "İşleniyor..." : "Hesapları aç"}
          </Button>
        </div>
      </form>

      {state.kind === "error" ? (
        <p role="alert" className="text-sm text-red-600">
          {state.message}
        </p>
      ) : null}

      {state.kind === "report" ? <Report state={state} /> : null}
    </div>
  );
}

function Report({
  state,
}: {
  state: Extract<CustomerImportState, { kind: "report" }>;
}) {
  const { report } = state;
  const ok = report.issues.length === 0;

  return (
    <section className="flex flex-col gap-3" aria-live="polite">
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={ok ? "success" : "warning"}>
          {report.dryRun ? "Önizleme" : "Tamamlandı"}
        </Badge>
        <p className="text-sm">
          {report.dryRun
            ? ok
              ? `${report.totalRows} satır okundu: ${report.created} yeni hesap açılacak, ${report.skippedExisting} e-posta zaten kayıtlı olduğu için atlanacak. “Hesapları aç” ile kaydedin.`
              : "Düzeltilmesi gereken satırlar var; hata varken hiçbir hesap açılmaz."
            : ok
              ? `${report.created} müşteri hesabı açıldı, ${report.skippedExisting} kayıtlı e-posta atlandı.`
              : "Hata olduğu için hiçbir hesap açılmadı."}
        </p>
      </div>

      {report.suspicious.length > 0 ? (
        <details className="rounded-xl border border-amber-200 bg-amber-50/50 px-4 py-3 text-sm">
          <summary className="cursor-pointer font-medium text-amber-900">
            {report.suspicious.length} şüpheli (bot benzeri) kayıt{" "}
            {report.skippedSuspicious ? "atlanacak / atlandı" : "dahil edildi"}
          </summary>
          <ul className="mt-2 flex max-h-64 flex-col gap-1 overflow-y-auto text-[13px] text-slate-700">
            {report.suspicious.map((item) => (
              <li key={item.row}>
                Satır {item.row}: {item.name} · {item.email}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {report.issues.length > 0 ? (
        <div className="overflow-x-auto">
          <Table>
            <THead>
              <tr>
                <TH>Satır</TH>
                <TH>Sorun</TH>
              </tr>
            </THead>
            <TBody>
              {report.issues.map((issue, index) => (
                <TR key={`${issue.row}-${index}`}>
                  <TD>{issue.row}</TD>
                  <TD>{issue.message}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      ) : null}
    </section>
  );
}
