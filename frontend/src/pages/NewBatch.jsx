import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import JSZip from "jszip";
import Papa from "papaparse";
import { IssuerLayout } from "../components/Layout.jsx";
import { Badge } from "../components/ui/Badge.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Icon } from "../components/ui/Icon.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import { api } from "../lib/api.js";
import { config } from "../lib/config.js";

const STEPS = [
  { id: 1, label: "Batch Details" },
  { id: 2, label: "Recipients" },
  { id: 3, label: "Generate & Sign" },
  { id: 4, label: "Results" },
];

const LATIN_NAME_REGEX =
  /^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF .'-]+$/;
const HAS_LETTER_REGEX = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF]/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validateRecipient(row) {
  const name = (row.name || "").trim().replace(/\s+/g, " ");
  if (name.length < 2) return "Name must be at least 2 chars";
  if (name.length > 80) return "Name exceeds 80 chars";
  if (!LATIN_NAME_REGEX.test(name) || !HAS_LETTER_REGEX.test(name)) {
    return "Latin letters and . ' - only";
  }
  if (row.email && !EMAIL_REGEX.test(row.email.trim())) {
    return "Invalid email";
  }
  if (row.role && row.role.trim().length > 40) {
    return "Role exceeds 40 chars";
  }
  return "";
}

function parseCsvText(text) {
  const parsed = Papa.parse(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => String(h || "").trim().toLowerCase(),
  });

  if (!Array.isArray(parsed.data) || parsed.data.length === 0) {
    return [];
  }

  return parsed.data.map((row, idx) => ({
    id: `csv-${Date.now()}-${idx}`,
    name: String(row.name ?? row.recipientname ?? "").trim(),
    email: String(row.email ?? row.recipientemail ?? "").trim(),
    role: String(row.role ?? "").trim(),
  }));
}

function safeFilePart(name) {
  return String(name || "certificate")
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function NewBatch() {
  const { showToast } = useToast();
  const [step, setStep] = useState(1);
  const [batchId] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `batch-${Date.now()}`
  );

  const [title, setTitle] = useState("Certificate of Participation");
  const [eventName, setEventName] = useState("AWS CodeQuest 2026");
  const [issueDate, setIssueDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [defaultRole, setDefaultRole] = useState("Participant");
  const [step1Error, setStep1Error] = useState("");

  const [recipients, setRecipients] = useState([]);
  const [manualName, setManualName] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [manualRole, setManualRole] = useState("");
  const [recipientError, setRecipientError] = useState("");

  const [generating, setGenerating] = useState(false);
  const [signedCount, setSignedCount] = useState(0);
  const [results, setResults] = useState([]);
  const [zipping, setZipping] = useState(false);

  const validatedRecipients = useMemo(
    () =>
      recipients.map((r) => ({
        ...r,
        error: validateRecipient(r),
      })),
    [recipients]
  );

  const validRows = useMemo(
    () => validatedRecipients.filter((r) => !r.error),
    [validatedRecipients]
  );

  function handleStep1Continue() {
    const t = title.trim();
    const ev = eventName.trim();
    if (t.length < 3 || t.length > 100) {
      setStep1Error("Certificate title must be 3 to 100 characters.");
      return;
    }
    if (ev.length < 3 || ev.length > 100) {
      setStep1Error("Event name must be 3 to 100 characters.");
      return;
    }
    if (!issueDate.trim()) {
      setStep1Error("Please select an issue date.");
      return;
    }
    setStep1Error("");
    setStep(2);
  }

  function handleDownloadSampleCsv() {
    const csv =
      "name,email,role\nAnanya Sharma,ananya@example.com,Participant\nRahul Kumar Das,rahul@example.com,Winner\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "realpaper-sample.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCsvUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsvText(text);
    if (parsed.length === 0) {
      showToast("No rows found in that CSV file.", "error");
      return;
    }
    setRecipients((prev) => [...prev, ...parsed].slice(0, 100));
    showToast(`Added ${parsed.length} row(s) from ${file.name}.`);
    e.target.value = "";
  }

  function handleAddManual() {
    if (!manualName.trim()) {
      setRecipientError("Enter a recipient name before adding.");
      return;
    }
    if (recipients.length >= 100) {
      setRecipientError("Maximum 100 recipients per batch.");
      return;
    }
    setRecipientError("");
    setRecipients((prev) => [
      ...prev,
      {
        id: `man-${Date.now()}-${prev.length}`,
        name: manualName.trim(),
        email: manualEmail.trim(),
        role: (manualRole || defaultRole || "Participant").trim(),
      },
    ]);
    setManualName("");
    setManualEmail("");
    setManualRole("");
  }

  async function issueChunkWithRetry(chunk, offset) {
    const body = {
      eventName: eventName.trim(),
      title: title.trim(),
      issueDate,
      batchId,
      rows: chunk.map((r) => ({
        name: r.name.trim(),
        email: r.email?.trim() || undefined,
        role: (r.role || defaultRole || "Participant").trim(),
      })),
    };

    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const res = await api("/issuer/certificates", {
          method: "POST",
          auth: true,
          body,
        });
        return (res.results || []).map((item, idx) => ({
          ...item,
          index: offset + idx,
          _sourceRow: chunk[idx],
        }));
      } catch (err) {
        lastErr = err;
      }
    }

    return chunk.map((r, idx) => ({
      index: offset + idx,
      ok: false,
      name: r.name,
      error: lastErr?.message || "Request failed",
      _sourceRow: r,
    }));
  }

  async function handleGenerateAndSign() {
    if (validRows.length === 0) return;
    setGenerating(true);
    setSignedCount(0);
    const collected = [];

    const isLiveApi =
      Boolean(config.apiUrl) && !config.apiUrl.includes("your-api-id");

    for (let i = 0; i < validRows.length; i += 10) {
      const chunk = validRows.slice(i, i + 10);
      if (isLiveApi) {
        const chunkResults = await issueChunkWithRetry(chunk, i);
        collected.push(...chunkResults);
      } else {
        await new Promise((resolve) => window.setTimeout(resolve, 260));
        chunk.forEach((r, idx) => {
          const code = Math.random().toString(36).slice(2, 14).toUpperCase();
          collected.push({
            index: i + idx,
            ok: true,
            name: r.name,
            certId: `RP-${code.padEnd(12, "0")}`,
            pdfBase64: null,
            _sourceRow: r,
          });
        });
      }
      setSignedCount(Math.min(i + chunk.length, validRows.length));
    }

    setResults(collected);
    setGenerating(false);
    setStep(4);
  }

  async function handleRetryFailed() {
    const failed = results.filter((r) => !r.ok && r._sourceRow);
    if (failed.length === 0) return;
    setGenerating(true);

    const retriedMap = new Map();
    for (let i = 0; i < failed.length; i += 10) {
      const slice = failed.slice(i, i + 10);
      const chunkRows = slice.map((f) => f._sourceRow);
      const chunkRes = await issueChunkWithRetry(chunkRows, 0);
      slice.forEach((orig, idx) => {
        retriedMap.set(orig.index, {
          ...chunkRes[idx],
          index: orig.index,
        });
      });
    }

    setResults((prev) =>
      prev.map((item) => retriedMap.get(item.index) || item)
    );
    setGenerating(false);
  }

  function handleDownloadResultPdf(item) {
    if (!item.pdfBase64) {
      showToast(
        `Preview mode: ${item.certId} PDF will download once backend is connected.`
      );
      return;
    }
    const bytes = Uint8Array.from(atob(item.pdfBase64), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${item.certId}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDownloadZip() {
    const ready = results.filter((r) => r.ok && r.pdfBase64);
    if (ready.length === 0) {
      showToast("No PDF bytes available to bundle.", "error");
      return;
    }
    setZipping(true);
    try {
      const zip = new JSZip();
      const csvRows = ["name,certId"];
      for (const item of ready) {
        const fileName = `${safeFilePart(item.name)}-${item.certId}.pdf`;
        zip.file(fileName, item.pdfBase64, { base64: true });
        csvRows.push(`"${String(item.name).replace(/"/g, '""')}",${item.certId}`);
      }
      zip.file("certificates.csv", csvRows.join("\n"));

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${safeFilePart(eventName)}-certificates.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      showToast("Failed to create ZIP archive.", "error");
    } finally {
      setZipping(false);
    }
  }

  const failedCount = results.filter((r) => !r.ok).length;
  const hasZipReady = results.some((r) => r.ok && r.pdfBase64);

  return (
    <IssuerLayout title="Issue Certificates">
      <nav
        aria-label="Batch issuance steps"
        className="w-full overflow-x-auto border-b border-[#27272A]"
      >
        <ol className="flex min-w-max items-center gap-6 sm:gap-8">
          {STEPS.map((s) => {
            const active = step === s.id;
            const canJump = s.id <= step && !generating;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  disabled={!canJump}
                  onClick={() => canJump && setStep(s.id)}
                  className={`relative -mb-px flex items-center gap-2 border-b-2 pt-1 pb-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    active
                      ? "border-[#60A5FA] text-[#FAFAFA]"
                      : "border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]"
                  }`}
                >
                  <span className="tabular-nums">{s.id}.</span>
                  <span>{s.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {step === 1 && (
        <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-6 rounded-xl border border-[#27272A] bg-[#18181B] p-6 lg:col-span-7">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[#FAFAFA]">
                Create certificate batch
              </h2>
              <p className="mt-1 text-sm text-[#A1A1AA]">
                These details apply to every certificate in the batch.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="flex flex-col gap-1.5 md:col-span-2">
                <span className="text-xs font-medium text-[#A1A1AA]">
                  Certificate title
                </span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-[#27272A] bg-[#111113] px-3 py-2 text-sm text-[#FAFAFA] focus:border-[#60A5FA] focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-[#A1A1AA]">
                  Event name
                </span>
                <input
                  type="text"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-[#27272A] bg-[#111113] px-3 py-2 text-sm text-[#FAFAFA] focus:border-[#60A5FA] focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-[#A1A1AA]">
                  Issue date
                </span>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-[#27272A] bg-[#111113] px-3 py-2 text-sm text-[#FAFAFA] focus:border-[#60A5FA] focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5 md:col-span-2">
                <span className="text-xs font-medium text-[#A1A1AA]">
                  Default role (used when CSV omits role)
                </span>
                <input
                  type="text"
                  value={defaultRole}
                  onChange={(e) => setDefaultRole(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-[#27272A] bg-[#111113] px-3 py-2 text-sm text-[#FAFAFA] focus:border-[#60A5FA] focus:outline-none"
                />
              </label>
            </div>

            {step1Error && (
              <p
                role="alert"
                className="rounded-lg border border-[#F87171]/40 bg-[#F87171]/10 px-3 py-2 text-sm text-[#F87171]"
              >
                {step1Error}
              </p>
            )}

            <div className="flex flex-col justify-between gap-4 border-t border-[#27272A] pt-4 sm:flex-row sm:items-center">
              <p className="text-xs text-[#A1A1AA]">
                Will be signed with{" "}
                <span className="font-mono text-[#FAFAFA]">
                  alias/realpaper-signing
                </span>
              </p>
              <div className="flex items-center justify-end gap-2">
                <Link to="/issuer">
                  <Button variant="secondary">Cancel</Button>
                </Link>
                <Button onClick={handleStep1Continue}>
                  Continue to recipients
                </Button>
              </div>
            </div>
          </div>

          <aside
            aria-label="Live certificate preview"
            className="flex flex-col gap-4 rounded-xl border border-[#27272A] bg-[#18181B] p-6 lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#A1A1AA]">
                Live preview
              </span>
              <span className="rounded border border-[#27272A] bg-[#111113] px-2 py-0.5 text-xs text-[#A1A1AA]">
                Sample layout
              </span>
            </div>

            <div className="flex flex-col gap-5 rounded-xl border border-[#3F3F46] bg-[#111113] p-5">
              <div className="flex items-center justify-between border-b border-[#27272A] pb-3.5">
                <div className="flex items-center gap-2 text-[#FAFAFA]">
                  <span className="flex h-5 w-5 items-center justify-center rounded bg-[#60A5FA] text-[#09090B]">
                    <Icon name="verified_user" className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-xs font-semibold tracking-wide">
                    REAL PAPER
                  </span>
                </div>
                <span className="text-xs text-[#A1A1AA]">Approved Issuer</span>
              </div>

              <div className="flex flex-col gap-1.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                  Official Credential
                </p>
                <h3 className="text-base font-semibold text-[#FAFAFA]">
                  {title || "Certificate Title"}
                </h3>
                <p className="text-xs text-[#A1A1AA]">
                  {eventName || "Event Name"}
                </p>
              </div>

              <div className="flex flex-col gap-1 rounded-lg border border-[#27272A] bg-[#18181B] p-4">
                <span className="text-xs text-[#A1A1AA]">Awarded to</span>
                <span className="text-base font-semibold text-[#FAFAFA]">
                  Ananya Sharma
                </span>
                <span className="text-xs text-[#A1A1AA]">
                  {defaultRole || "Participant"}
                </span>
              </div>

              <div className="flex items-end justify-between gap-4 border-t border-[#27272A] pt-3.5">
                <div className="flex flex-col gap-1 text-xs text-[#A1A1AA]">
                  <span>
                    Issued{" "}
                    <span className="font-mono text-[#FAFAFA] tabular-nums">
                      {issueDate}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums">
                    ID: RP-7K2M9QX4TB3H
                  </span>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded border border-[#3F3F46] bg-[#18181B] text-[#FAFAFA]">
                  <Icon name="qr_code_2" className="h-6 w-6" />
                </div>
              </div>
            </div>
          </aside>
        </section>
      )}

      {step === 2 && (
        <section className="flex flex-col gap-5 rounded-xl border border-[#27272A] bg-[#18181B] p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-semibold text-[#FAFAFA]">
                Add recipients
              </h2>
              <p className="mt-1 text-sm text-[#A1A1AA]">
                Upload a CSV file or add recipients manually (max 100 rows per batch).
              </p>
            </div>
            <Button variant="secondary" onClick={handleDownloadSampleCsv}>
              <Icon name="download" className="h-4 w-4" />
              <span>Download Sample CSV</span>
            </Button>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-[#27272A] bg-[#111113] px-4 py-3 text-sm text-[#A1A1AA]">
            <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Each API request signs up to{" "}
              <strong className="font-semibold text-[#FAFAFA]">10 rows</strong>.
              Larger batches are split into sequential chunks automatically.
              Invalid rows are excluded before generation.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#3F3F46] bg-[#111113] p-6 text-center transition-colors hover:border-[#60A5FA]">
              <Icon name="upload_file" className="mb-1.5 h-6 w-6 text-[#FAFAFA]" />
              <span className="text-sm font-medium text-[#FAFAFA]">
                Drag CSV here or click to upload
              </span>
              <span className="mt-1 text-xs text-[#A1A1AA]">
                Columns: name (required), email (optional), role (optional)
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={handleCsvUpload}
              />
            </label>

            <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#27272A] bg-[#111113] p-4">
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-[#FAFAFA]">
                  Add recipient manually
                </span>
                <div className="flex flex-col gap-2">
                  <input
                    type="text"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="Full name (e.g., Ananya Sharma)"
                    className="w-full rounded-lg border border-[#27272A] bg-[#18181B] px-3 py-2 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#60A5FA] focus:outline-none"
                  />
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="email"
                      value={manualEmail}
                      onChange={(e) => setManualEmail(e.target.value)}
                      placeholder="Email (optional)"
                      className="flex-1 rounded-lg border border-[#27272A] bg-[#18181B] px-3 py-2 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#60A5FA] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={manualRole}
                      onChange={(e) => setManualRole(e.target.value)}
                      placeholder={`Role (${defaultRole})`}
                      className="flex-1 rounded-lg border border-[#27272A] bg-[#18181B] px-3 py-2 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#60A5FA] focus:outline-none"
                    />
                    <Button variant="secondary" onClick={handleAddManual}>
                      Add
                    </Button>
                  </div>
                </div>
                {recipientError && (
                  <p role="alert" className="text-xs text-[#F87171]">
                    {recipientError}
                  </p>
                )}
              </div>
              <p className="text-xs text-[#A1A1AA]">
                {validRows.length} valid,{" "}
                {validatedRecipients.length - validRows.length} with problems.
              </p>
            </div>
          </div>

          {validatedRecipients.length > 0 && (
            <div className="w-full overflow-x-auto rounded-lg border border-[#27272A]">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-[#27272A] bg-[#111113]">
                  <tr>
                    <th className="px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                      Recipient Name
                    </th>
                    <th className="px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                      Email
                    </th>
                    <th className="px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                      Role
                    </th>
                    <th className="px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                      Status
                    </th>
                    <th className="px-4 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272A]">
                  {validatedRecipients.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-3 text-sm text-[#FAFAFA]">
                        {row.name || "—"}
                      </td>
                      <td className="px-4 py-3 text-sm text-[#A1A1AA]">
                        {row.email || "—"}
                      </td>
                      <td className="px-4 py-3 text-sm text-[#A1A1AA]">
                        {row.role || defaultRole}
                      </td>
                      <td className="px-4 py-3">
                        {row.error ? (
                          <Badge tone="invalid">{row.error}</Badge>
                        ) : (
                          <Badge tone="verified">Valid</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setRecipients((prev) =>
                              prev.filter((r) => r.id !== row.id)
                            )
                          }
                          className="text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA]"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-between gap-3 border-t border-[#27272A] pt-4">
            <Button variant="secondary" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button
              disabled={validRows.length === 0}
              onClick={() => setStep(3)}
            >
              Continue to Generate &amp; Sign ({validRows.length})
            </Button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="flex flex-col gap-5 rounded-xl border border-[#27272A] bg-[#18181B] p-6">
          <div>
            <h2 className="text-xl font-semibold text-[#FAFAFA]">
              Generate &amp; sign certificates
            </h2>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Review your batch summary before signing PDFs in AWS KMS. Do not
              close this tab while signing is in progress.
            </p>
          </div>

          <dl className="grid grid-cols-1 gap-4 rounded-xl border border-[#27272A] bg-[#111113] p-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[#A1A1AA]">Certificate title</dt>
              <dd className="mt-0.5 text-sm font-medium text-[#FAFAFA]">
                {title}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#A1A1AA]">Event name</dt>
              <dd className="mt-0.5 text-sm font-medium text-[#FAFAFA]">
                {eventName}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#A1A1AA]">Issue date</dt>
              <dd className="mt-0.5 font-mono text-sm text-[#FAFAFA]">
                {issueDate}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#A1A1AA]">Valid recipients</dt>
              <dd className="mt-0.5 font-mono text-sm text-[#FAFAFA]">
                {validRows.length} certificate(s)
              </dd>
            </div>
          </dl>

          {generating && (
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-[#FAFAFA]">
                <span>Signing certificates...</span>
                <span className="font-mono tabular-nums">
                  {signedCount} / {validRows.length}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#111113]">
                <div
                  className="h-full bg-[#60A5FA] transition-all"
                  style={{
                    width: `${(signedCount / Math.max(validRows.length, 1)) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="flex justify-between gap-3 border-t border-[#27272A] pt-4">
            <Button
              variant="secondary"
              disabled={generating}
              onClick={() => setStep(2)}
            >
              Back
            </Button>
            <Button loading={generating} onClick={handleGenerateAndSign}>
              Generate &amp; Sign Certificates
            </Button>
          </div>
        </section>
      )}

      {step === 4 && (
        <section className="flex flex-col gap-5 rounded-xl border border-[#27272A] bg-[#18181B] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-[#FAFAFA]">
                Batch results
              </h2>
              <p className="mt-1 text-sm text-[#A1A1AA]">
                {results.filter((r) => r.ok).length} of {results.length}{" "}
                certificate(s) signed cleanly.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {failedCount > 0 && (
                <Button
                  variant="secondary"
                  loading={generating}
                  onClick={handleRetryFailed}
                >
                  Retry failed ({failedCount})
                </Button>
              )}
              {hasZipReady && (
                <Button
                  variant="secondary"
                  loading={zipping}
                  onClick={handleDownloadZip}
                >
                  <Icon name="folder_zip" className="h-4 w-4" />
                  <span>Download all (ZIP)</span>
                </Button>
              )}
              <Link to="/issuer">
                <Button>Go to Dashboard</Button>
              </Link>
            </div>
          </div>

          <div className="w-full overflow-x-auto rounded-lg border border-[#27272A]">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-[#27272A] bg-[#111113]">
                <tr>
                  <th className="px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                    Recipient
                  </th>
                  <th className="px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                    Certificate ID
                  </th>
                  <th className="px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                    Status
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                    Download
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272A]">
                {results.map((item) => (
                  <tr key={`${item.index}-${item.name}`}>
                    <td className="px-4 py-3 text-sm text-[#FAFAFA]">
                      {item.name}
                    </td>
                    <td className="px-4 py-3 font-mono text-sm text-[#FAFAFA]">
                      {item.certId || "—"}
                    </td>
                    <td className="px-4 py-3">
                      {item.ok ? (
                        <Badge tone="verified">Signed</Badge>
                      ) : (
                        <Badge tone="invalid">{item.error || "Failed"}</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {item.ok && (
                        <Button
                          variant="secondary"
                          onClick={() => handleDownloadResultPdf(item)}
                          className="px-3 py-1.5 text-xs"
                        >
                          <Icon name="download" className="h-3.5 w-3.5" />
                          <span>PDF</span>
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </IssuerLayout>
  );
}
