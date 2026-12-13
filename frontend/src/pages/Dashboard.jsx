import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { IssuerLayout } from "../components/Layout.jsx";
import { Badge } from "../components/ui/Badge.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Icon } from "../components/ui/Icon.jsx";
import { Modal } from "../components/ui/Modal.jsx";
import { Spinner } from "../components/ui/Spinner.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import { api } from "../lib/api.js";
import { config } from "../lib/config.js";

function normalizeCert(item) {
  const isRevoked = String(item.status || "").toUpperCase() === "REVOKED";
  return {
    ...item,
    statusLabel: isRevoked ? "Revoked" : "Active",
    displayDate: item.issueDate || (item.createdAt ? item.createdAt.slice(0, 10) : "—"),
    verifyCount: Number(item.verifyCount || 0),
  };
}

export default function Dashboard() {
  const { showToast } = useToast();
  const isLiveApi =
    Boolean(config.apiUrl) && !config.apiUrl.includes("your-api-id");

  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState({ key: null, asc: true });

  const [downloadingId, setDownloadingId] = useState("");
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revoking, setRevoking] = useState(false);

  const [scansTarget, setScansTarget] = useState(null);
  const [scansList, setScansList] = useState([]);
  const [scansLoading, setScansLoading] = useState(false);

  const loadCertificates = useCallback(async () => {
    if (!isLiveApi) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
    try {
      const data = await api("/issuer/certificates", { auth: true });
      setCerts((data.items || []).map(normalizeCert));
    } catch (err) {
      setLoadError(err.message || "Could not load certificates.");
    } finally {
      setLoading(false);
    }
  }, [isLiveApi]);

  useEffect(() => {
    loadCertificates();
  }, [loadCertificates]);

  const filteredCerts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = certs.filter((item) => {
      const matchText =
        !q ||
        item.certId.toLowerCase().includes(q) ||
        item.recipientName.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        (item.eventName || "").toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "all" || item.statusLabel === statusFilter;
      return matchText && matchStatus;
    });

    if (!sort.key) return list;

    return [...list].sort((a, b) => {
      const valA = String(a[sort.key] || "").toLowerCase();
      const valB = String(b[sort.key] || "").toLowerCase();
      if (valA < valB) return sort.asc ? -1 : 1;
      if (valA > valB) return sort.asc ? 1 : -1;
      return 0;
    });
  }, [certs, search, statusFilter, sort]);

  const stats = useMemo(() => {
    const total = certs.length;
    const active = certs.filter((c) => c.statusLabel === "Active").length;
    const revoked = certs.filter((c) => c.statusLabel === "Revoked").length;
    const verifications = certs.reduce((sum, c) => sum + c.verifyCount, 0);
    return { total, active, revoked, verifications };
  }, [certs]);

  const recentActivity = useMemo(() => certs.slice(0, 5), [certs]);

  function toggleSort(key) {
    setSort((prev) =>
      prev.key === key ? { key, asc: !prev.asc } : { key, asc: true }
    );
  }

  async function handleDownload(row) {
    setDownloadingId(row.certId);
    try {
      const res = await api(
        `/issuer/certificates/${encodeURIComponent(row.certId)}/download`,
        { auth: true }
      );
      if (res?.url) {
        window.location.assign(res.url);
      }
    } catch (err) {
      showToast(err.message || "Failed to generate download link.", "error");
    } finally {
      setDownloadingId("");
    }
  }

  async function handleConfirmRevoke() {
    if (!revokeTarget) return;
    const reason = revokeReason.trim();
    if (reason.length < 3 || reason.length > 200) {
      showToast("Revocation reason must be 3 to 200 characters.", "error");
      return;
    }

    setRevoking(true);
    try {
      await api(
        `/issuer/certificates/${encodeURIComponent(revokeTarget.certId)}/revoke`,
        {
          method: "POST",
          auth: true,
          body: { reason },
        }
      );
      setCerts((prev) =>
        prev.map((c) =>
          c.certId === revokeTarget.certId
            ? { ...c, status: "REVOKED", statusLabel: "Revoked", revokedReason: reason }
            : c
        )
      );
      showToast(`${revokeTarget.certId} revoked.`);
      setRevokeTarget(null);
      setRevokeReason("");
    } catch (err) {
      showToast(err.message || "Revocation failed.", "error");
    } finally {
      setRevoking(false);
    }
  }

  async function handleOpenScans(row) {
    setScansTarget(row);
    setScansList([]);
    setScansLoading(true);
    try {
      const data = await api(
        `/issuer/certificates/${encodeURIComponent(row.certId)}/scans`,
        { auth: true }
      );
      setScansList(data.items || []);
    } catch {
      setScansList([]);
    } finally {
      setScansLoading(false);
    }
  }

  return (
    <IssuerLayout
      title="Overview"
      searchValue={search}
      onSearchChange={setSearch}
    >
      <section className="flex flex-col gap-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#FAFAFA]">
              Your certificates
            </h2>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Overview of credential issuance, public verifications, and active
              records.
            </p>
          </div>
          <Link to="/issuer/new">
            <Button>
              <Icon name="add" className="h-4 w-4" />
              <span>+ New batch</span>
            </Button>
          </Link>
        </div>

        <nav
          aria-label="Quick actions"
          className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
        >
          <Link
            to="/issuer/new"
            className="group flex items-center justify-between rounded-lg border border-[#27272A] bg-[#18181B] px-3 py-2.5 text-sm font-medium text-[#FAFAFA] transition-colors hover:border-[#3F3F46] hover:bg-[#1F1F24]"
          >
            <span className="flex items-center gap-2.5">
              <Icon name="add_circle" className="h-4 w-4 text-[#60A5FA]" />
              <span>Issue Certificate</span>
            </span>
            <Icon
              name="arrow_forward"
              className="h-4 w-4 text-[#A1A1AA] group-hover:text-[#FAFAFA]"
            />
          </Link>

          <a
            href="#recent-certificates"
            className="group flex items-center justify-between rounded-lg border border-[#27272A] bg-[#18181B] px-3 py-2.5 text-sm font-medium text-[#FAFAFA] transition-colors hover:border-[#3F3F46] hover:bg-[#1F1F24]"
          >
            <span className="flex items-center gap-2.5">
              <Icon name="table_rows" className="h-4 w-4 text-[#A1A1AA]" />
              <span>View All Certificates</span>
            </span>
            <Icon
              name="arrow_forward"
              className="h-4 w-4 text-[#A1A1AA] group-hover:text-[#FAFAFA]"
            />
          </a>

          <Link
            to="/"
            className="group flex items-center justify-between rounded-lg border border-[#27272A] bg-[#18181B] px-3 py-2.5 text-sm font-medium text-[#FAFAFA] transition-colors hover:border-[#3F3F46] hover:bg-[#1F1F24]"
          >
            <span className="flex items-center gap-2.5">
              <Icon name="verified_user" className="h-4 w-4 text-[#A1A1AA]" />
              <span>Verify Certificate</span>
            </span>
            <Icon
              name="arrow_forward"
              className="h-4 w-4 text-[#A1A1AA] group-hover:text-[#FAFAFA]"
            />
          </Link>

          <Link
            to="/issuer/radar"
            className="group flex items-center justify-between rounded-lg border border-[#27272A] bg-[#18181B] px-3 py-2.5 text-sm font-medium text-[#FAFAFA] transition-colors hover:border-[#3F3F46] hover:bg-[#1F1F24]"
          >
            <span className="flex items-center gap-2.5">
              <Icon name="radar" className="h-4 w-4 text-[#FBBF24]" />
              <span>Fraud Radar</span>
            </span>
            <Icon
              name="arrow_forward"
              className="h-4 w-4 text-[#A1A1AA] group-hover:text-[#FAFAFA]"
            />
          </Link>
        </nav>
      </section>

      <section
        aria-label="Certificate metrics"
        className="grid grid-cols-1 divide-y divide-[#27272A] rounded-xl border border-[#27272A] bg-[#18181B] sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-4"
      >
        <article className="flex flex-col justify-between gap-2 px-5 py-4">
          <span className="text-xs font-medium text-[#A1A1AA]">
            Total Issued
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-3xl font-bold tracking-tight text-[#FAFAFA] tabular-nums">
              {stats.total}
            </p>
            <span className="text-xs text-[#A1A1AA]">Live DynamoDB</span>
          </div>
        </article>

        <article className="flex flex-col justify-between gap-2 px-5 py-4">
          <span className="text-xs font-medium text-[#A1A1AA]">Active</span>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-3xl font-bold tracking-tight text-[#FAFAFA] tabular-nums">
              {stats.active}
            </p>
            <Badge tone="verified">Verified</Badge>
          </div>
        </article>

        <article className="flex flex-col justify-between gap-2 px-5 py-4">
          <span className="text-xs font-medium text-[#A1A1AA]">Revoked</span>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-3xl font-bold tracking-tight text-[#FAFAFA] tabular-nums">
              {stats.revoked}
            </p>
            <Badge tone="pending">Revoked</Badge>
          </div>
        </article>

        <article className="flex flex-col justify-between gap-2 px-5 py-4">
          <span className="text-xs font-medium text-[#A1A1AA]">
            Total Verifications
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-3xl font-bold tracking-tight text-[#FAFAFA] tabular-nums">
              {stats.verifications}
            </p>
            <span className="font-mono text-xs text-[#A1A1AA] tabular-nums">
              Public scans
            </span>
          </div>
        </article>
      </section>

      {recentActivity.length > 0 && (
        <section className="rounded-xl border border-[#27272A] bg-[#18181B]">
          <div className="flex items-center justify-between border-b border-[#27272A] px-5 py-3.5">
            <h3 className="text-base font-semibold text-[#FAFAFA]">
              Recent Issuance Activity
            </h3>
            <span className="text-xs text-[#A1A1AA]">Latest records</span>
          </div>
          <ol className="divide-y divide-[#27272A] px-5">
            {recentActivity.map((item) => (
              <li
                key={item.certId}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      item.statusLabel === "Active"
                        ? "bg-[#34D399]"
                        : "bg-[#FBBF24]"
                    }`}
                  />
                  <span className="font-mono text-xs text-[#FAFAFA]">
                    {item.certId}
                  </span>
                  <span className="text-[#FAFAFA]">{item.recipientName}</span>
                  <span className="text-xs text-[#A1A1AA]">
                    · {item.eventName}
                  </span>
                </div>
                <span className="font-mono text-xs text-[#A1A1AA] tabular-nums">
                  {item.verifyCount} scan(s) · {item.displayDate}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section
        id="recent-certificates"
        className="overflow-hidden rounded-xl border border-[#27272A] bg-[#18181B]"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-[#27272A] px-5 py-3.5 lg:flex-row lg:items-center">
          <div className="flex items-baseline gap-2.5">
            <h3 className="text-base font-semibold text-[#FAFAFA]">
              Recent Certificates
            </h3>
            <span className="font-mono text-xs text-[#A1A1AA] tabular-nums">
              {filteredCerts.length} of {certs.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex flex-1 items-center sm:flex-initial">
              <Icon
                name="search"
                className="pointer-events-none absolute left-2.5 h-4 w-4 text-[#A1A1AA]"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by ID or recipient..."
                aria-label="Filter certificates"
                className="w-full rounded-lg border border-[#27272A] bg-[#111113] py-1.5 pr-3 pl-8 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#60A5FA] focus:outline-none sm:w-56"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="rounded-lg border border-[#27272A] bg-[#111113] px-3 py-1.5 text-sm text-[#FAFAFA] focus:border-[#60A5FA] focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Revoked">Revoked</option>
            </select>

            <Button
              variant="secondary"
              onClick={loadCertificates}
              className="px-3 py-1.5 text-xs"
            >
              Refresh
            </Button>
          </div>
        </div>

        {loading && (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-[#A1A1AA]">
            <Spinner className="h-5 w-5 text-[#60A5FA]" />
            <span>Loading certificates from AWS...</span>
          </div>
        )}

        {!loading && loadError && (
          <div className="flex flex-col items-center gap-3 p-8 text-center">
            <p className="text-sm text-[#F87171]">{loadError}</p>
            <Button variant="secondary" onClick={loadCertificates}>
              Retry
            </Button>
          </div>
        )}

        {!loading && !loadError && certs.length === 0 && (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <Icon name="description" className="h-7 w-7 text-[#A1A1AA]" />
            <p className="text-base font-semibold text-[#FAFAFA]">
              No certificates issued yet
            </p>
            <p className="max-w-md text-sm text-[#A1A1AA]">
              Issue your first certificate batch to sign PDFs with AWS KMS and
              generate verifiable QR codes.
            </p>
            <Link to="/issuer/new">
              <Button>Create your first batch</Button>
            </Link>
          </div>
        )}

        {!loading && !loadError && certs.length > 0 && (
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-[#27272A] bg-[#111113]">
                <tr>
                  {[
                    { key: "certId", label: "Certificate ID" },
                    { key: "recipientName", label: "Recipient" },
                    { key: null, label: "Event / Title" },
                    { key: "issueDate", label: "Issue Date" },
                    { key: "statusLabel", label: "Status" },
                    { key: "verifyCount", label: "Scans" },
                  ].map((col) => (
                    <th
                      key={col.label}
                      scope="col"
                      className="whitespace-nowrap px-5 py-2.5 text-xs font-medium uppercase tracking-wider text-[#A1A1AA]"
                    >
                      {col.key ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(col.key)}
                          className="inline-flex items-center gap-1 uppercase hover:text-[#FAFAFA]"
                        >
                          <span>{col.label}</span>
                          <Icon name="unfold_more" className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        col.label
                      )}
                    </th>
                  ))}
                  <th
                    scope="col"
                    className="whitespace-nowrap px-5 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-[#A1A1AA]"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272A]">
                {filteredCerts.map((row) => (
                  <tr
                    key={row.certId}
                    className="transition-colors hover:bg-[#1F1F24]"
                  >
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono text-sm text-[#FAFAFA]">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/v/${encodeURIComponent(row.certId)}`}
                          className="hover:text-[#60A5FA] hover:underline"
                        >
                          {row.certId}
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(row.certId);
                            showToast("Certificate ID copied.");
                          }}
                          aria-label={`Copy ${row.certId}`}
                          className="rounded p-1 text-[#A1A1AA] hover:bg-[#27272A] hover:text-[#FAFAFA]"
                        >
                          <Icon name="content_copy" className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm font-medium text-[#FAFAFA]">
                      {row.recipientName}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm text-[#A1A1AA]">
                      {row.eventName || row.title}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm tabular-nums text-[#A1A1AA]">
                      {row.displayDate}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <Badge
                        tone={
                          row.statusLabel === "Active" ? "verified" : "pending"
                        }
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            row.statusLabel === "Active"
                              ? "bg-[#34D399]"
                              : "bg-[#FBBF24]"
                          }`}
                        />
                        <span>{row.statusLabel}</span>
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-[#A1A1AA] tabular-nums">
                      {row.verifyCount}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          title="Download PDF"
                          disabled={downloadingId === row.certId}
                          aria-label={`Download ${row.certId}`}
                          onClick={() => handleDownload(row)}
                          className="rounded p-1.5 text-[#A1A1AA] hover:bg-[#27272A] hover:text-[#FAFAFA] disabled:opacity-50"
                        >
                          {downloadingId === row.certId ? (
                            <Spinner className="h-4 w-4" />
                          ) : (
                            <Icon name="download" className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="View Scan History"
                          aria-label={`View scans for ${row.certId}`}
                          onClick={() => handleOpenScans(row)}
                          className="rounded p-1.5 text-[#A1A1AA] hover:bg-[#27272A] hover:text-[#FAFAFA]"
                        >
                          <Icon name="history" className="h-4 w-4" />
                        </button>
                        {row.statusLabel === "Active" && (
                          <button
                            type="button"
                            title="Revoke Certificate"
                            aria-label={`Revoke ${row.certId}`}
                            onClick={() => {
                              setRevokeTarget(row);
                              setRevokeReason("");
                            }}
                            className="rounded p-1.5 text-[#A1A1AA] hover:bg-[#F87171]/15 hover:text-[#F87171]"
                          >
                            <Icon name="block" className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !loadError && certs.length > 0 && filteredCerts.length === 0 && (
          <div className="flex flex-col items-center gap-2 border-t border-[#27272A] px-6 py-10 text-center">
            <Icon name="search_off" className="h-6 w-6 text-[#A1A1AA]" />
            <p className="text-base font-semibold text-[#FAFAFA]">
              No matching certificates
            </p>
            <Button
              variant="secondary"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
              }}
              className="mt-1"
            >
              Clear filters
            </Button>
          </div>
        )}
      </section>

      <Modal
        open={Boolean(revokeTarget)}
        onClose={() => !revoking && setRevokeTarget(null)}
        title="Revoke Certificate"
      >
        <p>
          Certificate{" "}
          <span className="font-mono text-[#FAFAFA]">
            {revokeTarget?.certId}
          </span>{" "}
          will immediately show as revoked on public verification. This cannot
          be undone.
        </p>
        <label className="mt-4 flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#FAFAFA]">
            Reason for revocation (3–200 chars)
          </span>
          <textarea
            rows={3}
            value={revokeReason}
            onChange={(e) => setRevokeReason(e.target.value)}
            placeholder="e.g., Issued with incorrect credential title"
            className="w-full rounded-lg border border-[#27272A] bg-[#111113] px-3 py-2 text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#60A5FA] focus:outline-none"
          />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="secondary"
            disabled={revoking}
            onClick={() => setRevokeTarget(null)}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={revoking}
            onClick={handleConfirmRevoke}
          >
            Revoke Certificate
          </Button>
        </div>
      </Modal>

      <Modal
        open={Boolean(scansTarget)}
        onClose={() => setScansTarget(null)}
        title={`Scan History — ${scansTarget?.certId || ""}`}
      >
        {scansLoading ? (
          <div className="flex items-center justify-center gap-2 py-6 text-sm text-[#A1A1AA]">
            <Spinner className="h-4 w-4" />
            <span>Loading scan logs...</span>
          </div>
        ) : scansList.length === 0 ? (
          <p className="py-4 text-sm text-[#A1A1AA]">No scans recorded yet.</p>
        ) : (
          <ul className="divide-y divide-[#27272A]">
            {scansList.map((scan, idx) => (
              <li
                key={`${scan.ts}-${idx}`}
                className="flex items-center justify-between py-3"
              >
                <div>
                  <p className="text-sm font-medium text-[#FAFAFA]">
                    {scan.city || "Unknown"}, {scan.country || "Unknown"}
                  </p>
                  <p className="text-xs text-[#A1A1AA] tabular-nums">
                    {scan.ts} · via {scan.method}
                    {scan.synthetic ? " (Simulated)" : ""}
                  </p>
                </div>
                <Badge
                  tone={scan.result === "VALID" ? "verified" : "pending"}
                >
                  {scan.result}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </IssuerLayout>
  );
}
