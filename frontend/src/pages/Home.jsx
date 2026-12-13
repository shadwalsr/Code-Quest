import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Html5Qrcode } from "html5-qrcode";
import HeroSection from "../components/HeroSection.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Icon } from "../components/ui/Icon.jsx";
import {
  extractCertIdFromQr,
  isValidCertIdFormat,
  normalizeCertId,
  sha256File,
} from "../lib/crypto.js";

const TABS = [
  { id: "id", label: "Certificate ID", icon: "tag" },
  { id: "qr", label: "Scan QR", icon: "qr_code_scanner" },
  { id: "pdf", label: "Upload PDF", icon: "upload_file" },
];

export default function Home() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("id");

  const [certId, setCertId] = useState("");
  const [idError, setIdError] = useState("");

  const [qrStatus, setQrStatus] = useState(
    "Camera access is only requested when you start scanning."
  );
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef(null);

  const [pdfFile, setPdfFile] = useState(null);
  const [pdfCertId, setPdfCertId] = useState("");
  const [pdfError, setPdfError] = useState("");
  const [hashing, setHashing] = useState(false);

  const stopCamera = async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (scanner) {
      try {
        await scanner.stop();
      } catch {
        // Ignore if already stopped
      }
      try {
        scanner.clear();
      } catch {
        // Ignore clear errors
      }
    }
    setScanning(false);
  };

  useEffect(() => {
    if (activeTab !== "qr") {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [activeTab]);

  async function handleStartCamera() {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setQrStatus(
        "Camera access is unavailable in this browser. Enter the certificate ID manually or upload the PDF."
      );
      return;
    }

    await stopCamera();
    try {
      const scanner = new Html5Qrcode("qr-reader");
      scannerRef.current = scanner;
      setScanning(true);
      setQrStatus("Camera active. Point at a Real Paper QR code.");

      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          const parsedId = extractCertIdFromQr(decodedText);
          if (parsedId) {
            await stopCamera();
            navigate(`/v/${encodeURIComponent(parsedId)}`);
          } else {
            setQrStatus(
              "QR code detected, but it does not contain a valid Real Paper ID."
            );
          }
        },
        () => {}
      );
    } catch {
      await stopCamera();
      setQrStatus(
        "Camera permission was denied or no camera was detected. Use Certificate ID or Upload PDF instead."
      );
    }
  }

  function handleIdSubmit(e) {
    e.preventDefault();
    const normalized = normalizeCertId(certId);
    if (!isValidCertIdFormat(normalized)) {
      setIdError(
        "That doesn't look like a Real Paper ID (example: RP-7K2M9QX4TB3H)."
      );
      return;
    }
    setIdError("");
    navigate(`/v/${encodeURIComponent(normalized)}`);
  }

  async function handlePdfSubmit(e) {
    e.preventDefault();
    const normalized = normalizeCertId(pdfCertId);
    if (!isValidCertIdFormat(normalized)) {
      setPdfError(
        "Enter a valid certificate ID alongside the PDF file (example: RP-7K2M9QX4TB3H)."
      );
      return;
    }
    if (!pdfFile) {
      setPdfError("Select a PDF file to calculate its SHA-256 fingerprint.");
      return;
    }

    setPdfError("");
    setHashing(true);
    try {
      const hash = await sha256File(pdfFile);
      navigate(`/v/${encodeURIComponent(normalized)}?sha256=${hash}`);
    } catch {
      setPdfError("Could not read that PDF file in your browser.");
    } finally {
      setHashing(false);
    }
  }

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#09090B] text-[#A1A1AA]">
      <HeroSection />

      <main className="flex-1">
        <section
          id="verify"
          className="bg-[#09090B] px-4 py-16 md:py-24 sm:px-6"
          aria-labelledby="verify-heading"
        >
          <div className="mx-auto max-w-2xl text-center">
            <p className="mb-3 font-mono text-xs tracking-wide text-[#A1A1AA]">
              Every certificate has a story. Make sure it&apos;s real.
            </p>
            <h2
              id="verify-heading"
              className="text-3xl font-bold tracking-tight text-[#FAFAFA] md:text-4xl"
            >
              Verify any certificate. Know it&apos;s authentic.
            </h2>
            <p className="mt-4 text-base text-[#A1A1AA]">
              Check the authenticity of a certificate issued through REAL PAPER.
              Enter a certificate ID, scan its QR code, or upload the PDF to
              verify its integrity.
            </p>
          </div>

          <div
            id="verify-card"
            className="mx-auto mt-10 max-w-2xl overflow-hidden rounded-xl border border-[#27272A] bg-[#18181B]"
          >
            <div
              role="tablist"
              aria-label="Verification methods"
              className="grid grid-cols-3 border-b border-[#27272A] bg-[#111113]"
            >
              {TABS.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex flex-col items-center justify-center gap-1.5 border-b-2 px-3 py-3.5 text-xs font-medium transition-colors sm:flex-row sm:gap-2 sm:text-sm ${
                      selected
                        ? "border-[#60A5FA] bg-[#18181B] text-[#FAFAFA]"
                        : "border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]"
                    }`}
                  >
                    <Icon name={tab.icon} className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-5 sm:p-6">
              {activeTab === "id" && (
                <form
                  onSubmit={handleIdSubmit}
                  className="flex flex-col gap-4"
                  noValidate
                >
                  <label className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-[#FAFAFA]">
                      Certificate ID
                    </span>
                    <input
                      type="text"
                      value={certId}
                      onChange={(e) => setCertId(e.target.value.toUpperCase())}
                      placeholder="RP-7K2M9QX4TB3H"
                      aria-describedby="cert-id-hint"
                      className="w-full rounded-lg border border-[#27272A] bg-[#111113] px-3.5 py-2.5 font-mono text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#60A5FA] focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/25"
                    />
                    <span
                      id="cert-id-hint"
                      className="text-xs text-[#A1A1AA]"
                    >
                      Printed near the verification QR code on the issued
                      certificate.
                    </span>
                  </label>

                  {idError && (
                    <p
                      role="alert"
                      className="rounded-lg border border-[#F87171]/40 bg-[#F87171]/10 px-3 py-2 text-sm text-[#F87171]"
                    >
                      {idError}
                    </p>
                  )}

                  <Button type="submit" className="w-full py-2.5">
                    <Icon name="verified_user" className="h-4 w-4" />
                    <span>Verify Certificate</span>
                  </Button>
                </form>
              )}

              {activeTab === "qr" && (
                <div className="flex flex-col items-center gap-4">
                  <div className="flex min-h-48 w-full flex-col items-center justify-center rounded-lg border border-dashed border-[#3F3F46] bg-[#111113] p-6 text-center">
                    <div
                      id="qr-reader"
                      className={scanning ? "w-full max-w-xs overflow-hidden rounded-lg" : "hidden"}
                    />
                    {!scanning && (
                      <div className="flex h-20 w-20 items-center justify-center rounded-lg border border-[#27272A] bg-[#18181B]">
                        <Icon
                          name="qr_code_scanner"
                          className="h-10 w-10 text-[#FAFAFA]"
                        />
                      </div>
                    )}
                    <p className="mt-4 text-sm text-[#FAFAFA]">{qrStatus}</p>
                    <p className="mt-1 text-xs text-[#A1A1AA]">
                      Point your device camera at the REAL PAPER QR code on the
                      certificate.
                    </p>
                  </div>

                  <div className="flex w-full flex-col gap-2 sm:flex-row">
                    {scanning ? (
                      <Button
                        variant="secondary"
                        onClick={stopCamera}
                        className="flex-1"
                      >
                        Stop Camera
                      </Button>
                    ) : (
                      <Button onClick={handleStartCamera} className="flex-1">
                        <Icon name="videocam" className="h-4 w-4" />
                        <span>Start Camera</span>
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      onClick={() => setActiveTab("id")}
                      className="flex-1"
                    >
                      Enter ID manually
                    </Button>
                  </div>
                </div>
              )}

              {activeTab === "pdf" && (
                <form
                  onSubmit={handlePdfSubmit}
                  className="flex flex-col gap-4"
                  noValidate
                >
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[#3F3F46] bg-[#111113] p-6 text-center transition-colors hover:border-[#60A5FA]">
                    <Icon
                      name="upload_file"
                      className="mb-2 h-7 w-7 text-[#FAFAFA]"
                    />
                    <span className="text-sm font-semibold text-[#FAFAFA]">
                      {pdfFile
                        ? pdfFile.name
                        : "Drag your certificate PDF here"}
                    </span>
                    <span className="mt-1 text-xs text-[#A1A1AA]">
                      {pdfFile
                        ? "Ready to calculate SHA-256 fingerprint locally"
                        : "or browse files (.pdf) — your file stays on your device"}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      className="sr-only"
                      onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-[#FAFAFA]">
                      Certificate ID
                    </span>
                    <input
                      type="text"
                      value={pdfCertId}
                      onChange={(e) =>
                        setPdfCertId(e.target.value.toUpperCase())
                      }
                      placeholder="RP-7K2M9QX4TB3H"
                      className="w-full rounded-lg border border-[#27272A] bg-[#111113] px-3.5 py-2.5 font-mono text-sm text-[#FAFAFA] placeholder-[#71717A] focus:border-[#60A5FA] focus:outline-none focus:ring-2 focus:ring-[#60A5FA]/25"
                    />
                    <span className="text-xs text-[#A1A1AA]">
                      Your browser computes a SHA-256 fingerprint locally and
                      never uploads the PDF file.
                    </span>
                  </label>

                  {pdfError && (
                    <p
                      role="alert"
                      className="rounded-lg border border-[#F87171]/40 bg-[#F87171]/10 px-3 py-2 text-sm text-[#F87171]"
                    >
                      {pdfError}
                    </p>
                  )}

                  <Button
                    type="submit"
                    loading={hashing}
                    className="w-full py-2.5"
                  >
                    <Icon name="fact_check" className="h-4 w-4" />
                    <span>Check Document Integrity</span>
                  </Button>
                </form>
              )}
            </div>

            <div className="flex items-start gap-2.5 border-t border-[#27272A] bg-[#111113]/70 px-5 py-3 sm:px-6">
              <Icon
                name="info"
                className="mt-0.5 h-4 w-4 shrink-0 text-[#A1A1AA]"
              />
              <p className="text-xs text-[#A1A1AA]">
                Verification scans may be logged with limited location
                information (city and country) for security monitoring. IP
                addresses and device fingerprints are not stored.
              </p>
            </div>
          </div>
        </section>

        <section
          id="platform"
          className="border-t border-[#27272A] bg-[#09090B] px-4 py-16 md:py-20 sm:px-6"
        >
          <div className="mx-auto max-w-5xl">
            <div className="mb-8">
              <h2 className="text-2xl font-bold tracking-tight text-[#FAFAFA]">
                How verification works
              </h2>
              <p className="mt-1 text-sm text-[#A1A1AA]">
                Three transparent steps to confirm any issued credential.
              </p>
            </div>

            <div className="grid grid-cols-1 divide-y divide-[#27272A] rounded-xl border border-[#27272A] bg-[#18181B] md:grid-cols-3 md:divide-x md:divide-y-0">
              <div className="flex flex-col gap-2 p-6">
                <span className="font-mono text-xs text-[#60A5FA]">STEP 01</span>
                <h3 className="text-base font-semibold text-[#FAFAFA]">
                  Enter or scan
                </h3>
                <p className="text-sm text-[#A1A1AA]">
                  Provide the certificate ID, scan the printed QR code, or
                  attach the PDF file alongside its ID.
                </p>
              </div>
              <div className="flex flex-col gap-2 p-6">
                <span className="font-mono text-xs text-[#60A5FA]">STEP 02</span>
                <h3 className="text-base font-semibold text-[#FAFAFA]">
                  Verify
                </h3>
                <p className="text-sm text-[#A1A1AA]">
                  REAL PAPER checks the authoritative certificate record, AWS
                  KMS signature, revocation status, and document fingerprint.
                </p>
              </div>
              <div className="flex flex-col gap-2 p-6">
                <span className="font-mono text-xs text-[#60A5FA]">STEP 03</span>
                <h3 className="text-base font-semibold text-[#FAFAFA]">
                  See the result
                </h3>
                <p className="text-sm text-[#A1A1AA]">
                  View immediately whether the certificate is valid, revoked by
                  its issuer, altered, or not found.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-[#27272A] bg-[#09090B] px-4 py-16 md:py-20 sm:px-6">
          <div className="mx-auto grid max-w-5xl grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-xl font-semibold text-[#FAFAFA]">
                Verification architecture
              </h2>
              <p className="mt-1.5 text-sm text-[#A1A1AA]">
                Designed around authoritative backend registries and verifiable
                cryptographic signatures.
              </p>
            </div>

            <div className="divide-y divide-[#27272A] border-y border-[#27272A] lg:col-span-8">
              <div className="flex items-start gap-4 py-4">
                <Icon
                  name="security"
                  className="mt-0.5 h-5 w-5 text-[#FAFAFA]"
                />
                <div>
                  <h3 className="text-base font-semibold text-[#FAFAFA]">
                    Secure verification
                  </h3>
                  <p className="mt-1 text-sm text-[#A1A1AA]">
                    Every verification request is checked against the
                    issuer&apos;s authoritative registry without requiring a
                    public account.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-4 py-4">
                <Icon name="key" className="mt-0.5 h-5 w-5 text-[#FAFAFA]" />
                <div>
                  <h3 className="text-base font-semibold text-[#FAFAFA]">
                    Cryptographic certificate signing
                  </h3>
                  <p className="mt-1 text-sm text-[#A1A1AA]">
                    Canonical certificate records and PDF SHA-256 fingerprints
                    are signed by backend AWS KMS keys to detect tampering.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-4 py-4">
                <Icon
                  name="visibility"
                  className="mt-0.5 h-5 w-5 text-[#FAFAFA]"
                />
                <div>
                  <h3 className="text-base font-semibold text-[#FAFAFA]">
                    Transparent verification results
                  </h3>
                  <p className="mt-1 text-sm text-[#A1A1AA]">
                    Clear check-by-check status reporting shows record
                    integrity, revocation state, and masked holder details.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-[#27272A] bg-[#18181B] px-4 py-14 sm:px-6">
          <div className="mx-auto flex max-w-5xl flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <h2 className="text-3xl font-bold tracking-tight text-[#FAFAFA]">
                Trust every credential.
              </h2>
              <p className="mt-2 text-base text-[#A1A1AA]">
                Verify certificates with confidence using REAL PAPER.
              </p>
            </div>
            <a href="#verify-card">
              <Button className="px-5 py-3">Verify a Certificate</Button>
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#27272A] bg-[#09090B] px-4 pt-12 pb-8 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12">
            <div className="flex flex-col gap-3 sm:col-span-2 lg:col-span-5">
              <div className="inline-flex items-center gap-2.5 text-[#FAFAFA]">
                <span className="flex h-6 w-6 items-center justify-center rounded bg-[#60A5FA] text-[#09090B]">
                  <Icon name="verified_user" className="h-4 w-4" />
                </span>
                <span className="text-sm font-semibold tracking-tight">
                  REAL PAPER
                </span>
              </div>
              <p className="max-w-sm text-sm text-[#A1A1AA]">
                Digital certificate issuance and public verification platform
                built for institutional authenticity, cryptographic integrity,
                and transparent credential checking.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 lg:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#FAFAFA]">
                Platform
              </h3>
              <a href="#verify-card" className="text-sm hover:text-[#FAFAFA]">
                Verify Certificate
              </a>
              <Link to="/login" className="text-sm hover:text-[#FAFAFA]">
                Issuer Login
              </Link>
              <a href="#platform" className="text-sm hover:text-[#FAFAFA]">
                How It Works
              </a>
            </div>

            <div className="flex flex-col gap-2.5 lg:col-span-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#FAFAFA]">
                Security
              </h3>
              <a href="#platform" className="text-sm hover:text-[#FAFAFA]">
                Certificate Authenticity
              </a>
              <a href="#verify-card" className="text-sm hover:text-[#FAFAFA]">
                Secure Verification
              </a>
              <a href="#verify-card" className="text-sm hover:text-[#FAFAFA]">
                Certificate Integrity
              </a>
            </div>

            <div className="flex flex-col gap-2.5 lg:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#FAFAFA]">
                Project
              </h3>
              <span className="text-sm">AWS CodeQuest 2026</span>
              <span className="text-sm">Track 4 — Real Paper</span>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-[#27272A] pt-6 text-xs sm:flex-row">
            <p>© 2026 REAL PAPER. All rights reserved.</p>
            <p>Built for AWS CodeQuest 2026</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
