"use client"

import { useState, useRef, useCallback } from "react"

// ─── Types ────────────────────────────────────────────────────────────────────

interface FingerprintResult {
  sha256:       string
  phash:        string
  title:        string
  owner:        string
  txHash:       string
  onChain:      boolean
  createdAt:    number
  verifyUrl:    string
  similarFound: boolean
  similarCount: number
  similar: Array<{
    sha256:   string
    title:    string
    owner:    string
    distance: number
  }>
}

type Status = "idle" | "dragging" | "processing" | "done" | "error"

// ─── Component ────────────────────────────────────────────────────────────────

export default function UploadPage() {
  const [status,   setStatus]   = useState<Status>("idle")
  const [file,     setFile]     = useState<File | null>(null)
  const [preview,  setPreview]  = useState<string | null>(null)
  const [title,    setTitle]    = useState("")
  const [owner,    setOwner]    = useState("")
  const [result,   setResult]   = useState<FingerprintResult | null>(null)
  const [errMsg,   setErrMsg]   = useState("")
  const [warnings, setWarnings] = useState<string[]>([])
  const [copied,   setCopied]   = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)

  // ── File handling ──────────────────────────────────────────────────────────

  const handleFile = useCallback((f: File) => {
    setFile(f)
    setResult(null)
    setErrMsg("")
    setWarnings([])
    const url = URL.createObjectURL(f)
    setPreview(url)
  }, [])

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setStatus("idle")
    const f = e.dataTransfer.files[0]
    if (f) handleFile(f)
  }, [handleFile])

  const onDragOver = (e: React.DragEvent) => { e.preventDefault(); setStatus("dragging") }
  const onDragLeave = () => setStatus("idle")
  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) handleFile(f)
  }

  // ── Submit ─────────────────────────────────────────────────────────────────

  async function handleSubmit() {
    if (!file || !title.trim() || !owner.trim()) return

    setStatus("processing")
    setErrMsg("")

    try {
      const form = new FormData()
      form.append("file",  file)
      form.append("title", title.trim())
      form.append("owner", owner.trim())

      const res  = await fetch("/api/fingerprint", { method: "POST", body: form })
      const json = await res.json()

      if (!res.ok || !json.success) {
        setErrMsg(json.error ?? "Terjadi kesalahan saat memproses karya.")
        setStatus("error")
        return
      }

      setResult(json.data)
      setWarnings(json.warnings ?? [])
      setStatus("done")
    } catch {
      setErrMsg("Gagal terhubung ke server. Pastikan `npm run dev` sudah berjalan.")
      setStatus("error")
    }
  }

  // ── Copy to clipboard ──────────────────────────────────────────────────────

  async function copyHash(text: string) {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const canSubmit = file && title.trim() && owner.trim() && status !== "processing"

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <main style={styles.main}>
      <div style={styles.container}>

        {/* Header */}
        <div style={styles.header}>
          <div style={styles.badge}>DIGITAL FINGERPRINT</div>
          <h1 style={styles.title}>Daftarkan Karya</h1>
          <p style={styles.subtitle}>
            Upload karya visualmu — sistem akan menghasilkan sidik jari digital
            dan mencatatnya permanen ke blockchain.
          </p>
        </div>

        {/* Form */}
        {status !== "done" && (
          <div style={styles.card}>

            {/* Drop zone */}
            <div
              style={{
                ...styles.dropzone,
                ...(status === "dragging" ? styles.dropzoneDragging : {}),
                ...(file ? styles.dropzoneHasFile : {}),
              }}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onClick={() => inputRef.current?.click()}
            >
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                style={{ display: "none" }}
                onChange={onInputChange}
              />

              {preview ? (
                <div style={styles.previewWrap}>
                  <img src={preview} alt="Preview" style={styles.preview} />
                  <div style={styles.previewOverlay}>
                    <span style={styles.previewLabel}>Klik untuk ganti</span>
                  </div>
                </div>
              ) : (
                <div style={styles.dropContent}>
                  <div style={styles.dropIcon}>⬆</div>
                  <p style={styles.dropText}>
                    {status === "dragging"
                      ? "Lepaskan file di sini"
                      : "Drag & drop atau klik untuk pilih file"}
                  </p>
                  <p style={styles.dropHint}>JPEG, PNG, WEBP, GIF — maks. 10MB</p>
                </div>
              )}
            </div>

            {/* Fields */}
            <div style={styles.fields}>
              <div style={styles.fieldGroup}>
                <label style={styles.label}>Judul Karya</label>
                <input
                  style={styles.input}
                  type="text"
                  placeholder="cth: Ilustrasi Kota Hujan #01"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  maxLength={120}
                />
              </div>
              <div style={styles.fieldGroup}>
                <label style={styles.label}>Nama / Wallet Address</label>
                <input
                  style={styles.input}
                  type="text"
                  placeholder="cth: Alice atau 0xf39Fd6..."
                  value={owner}
                  onChange={e => setOwner(e.target.value)}
                  maxLength={120}
                />
              </div>
            </div>

            {/* Error */}
            {errMsg && (
              <div style={styles.errorBox}>
                <span style={styles.errorIcon}>✕</span> {errMsg}
              </div>
            )}

            {/* Submit */}
            <button
              style={{
                ...styles.button,
                ...(!canSubmit ? styles.buttonDisabled : {}),
              }}
              onClick={handleSubmit}
              disabled={!canSubmit}
            >
              {status === "processing"
                ? <span style={styles.buttonLoading}>Memproses<Dots /></span>
                : "Daftarkan Karya →"}
            </button>

          </div>
        )}

        {/* Result */}
        {status === "done" && result && (
          <div style={styles.result}>

            {/* Success banner */}
            <div style={styles.successBanner}>
              <div style={styles.successIcon}>✓</div>
              <div>
                <div style={styles.successTitle}>Karya Berhasil Didaftarkan</div>
                <div style={styles.successSub}>
                  {result.onChain
                    ? "Tercatat permanen di blockchain + database lokal"
                    : "Tercatat di database lokal (blockchain offline)"}
                </div>
              </div>
            </div>

            {/* Preview thumbnail */}
            {preview && (
              <img src={preview} alt={result.title} style={styles.resultThumb} />
            )}

            {/* Data rows */}
            <div style={styles.dataTable}>
              <DataRow label="Judul"     value={result.title} />
              <DataRow label="Pemilik"   value={result.owner} />
              <DataRow label="Waktu"     value={new Date(result.createdAt).toLocaleString("id-ID")} />

              <DataRow
                label="SHA-256"
                value={result.sha256}
                mono
                onCopy={() => copyHash(result.sha256)}
                copied={copied}
              />
              <DataRow
                label="pHash"
                value={result.phash}
                mono
              />
              {result.txHash && (
                <DataRow
                  label="Tx Hash"
                  value={result.txHash}
                  mono
                  onCopy={() => copyHash(result.txHash)}
                />
              )}
            </div>

            {/* Warnings */}
            {warnings.length > 0 && (
              <div style={styles.warnBox}>
                {warnings.map((w, i) => (
                  <div key={i} style={styles.warnRow}>⚠ {w}</div>
                ))}
              </div>
            )}

            {/* Similar works */}
            {result.similarFound && (
              <div style={styles.similarBox}>
                <div style={styles.similarTitle}>
                  Ditemukan {result.similarCount} karya serupa yang sudah terdaftar:
                </div>
                {result.similar.map(s => (
                  <div key={s.sha256} style={styles.similarRow}>
                    <span style={styles.similarDist}>Jarak {s.distance}</span>
                    <span style={styles.similarName}>{s.title}</span>
                    <span style={styles.similarOwner}>oleh {s.owner}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Actions */}
            <div style={styles.actions}>
              <a
                href={result.verifyUrl}
                style={styles.actionPrimary}
              >
                Lihat Sertifikat →
              </a>
              <button
                style={styles.actionSecondary}
                onClick={() => {
                  setStatus("idle")
                  setFile(null)
                  setPreview(null)
                  setTitle("")
                  setOwner("")
                  setResult(null)
                  setWarnings([])
                }}
              >
                Daftarkan Karya Lain
              </button>
            </div>

          </div>
        )}

      </div>
    </main>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function DataRow({
  label, value, mono = false, onCopy, copied
}: {
  label: string
  value: string
  mono?: boolean
  onCopy?: () => void
  copied?: boolean
}) {
  return (
    <div style={styles.dataRow}>
      <span style={styles.dataLabel}>{label}</span>
      <span style={{ ...styles.dataValue, ...(mono ? styles.dataMono : {}) }}>
        {mono && value.length > 32 ? `${value.slice(0, 20)}...${value.slice(-8)}` : value}
        {onCopy && (
          <button style={styles.copyBtn} onClick={onCopy}>
            {copied ? "✓" : "⎘"}
          </button>
        )}
      </span>
    </div>
  )
}

function Dots() {
  return <span style={styles.dots}>...</span>
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles: Record<string, React.CSSProperties> = {
  main: {
    minHeight:       "100vh",
    background:      "#0a0a0f",
    color:           "#e8e8f0",
    fontFamily:      "'DM Mono', 'Fira Code', monospace",
    padding:         "40px 16px 80px",
  },
  container: {
    maxWidth:  640,
    margin:    "0 auto",
  },
  header: {
    marginBottom: 40,
  },
  badge: {
    display:       "inline-block",
    fontSize:      11,
    letterSpacing: "0.15em",
    color:         "#6ee7b7",
    border:        "1px solid #6ee7b7",
    borderRadius:  4,
    padding:       "3px 10px",
    marginBottom:  20,
  },
  title: {
    fontSize:     36,
    fontWeight:   700,
    margin:       "0 0 12px",
    letterSpacing: "-0.02em",
    color:        "#f0f0ff",
    fontFamily:   "'DM Mono', monospace",
  },
  subtitle: {
    fontSize:   14,
    color:      "#8888a8",
    lineHeight: 1.7,
    margin:     0,
  },
  card: {
    background:   "#13131f",
    border:       "1px solid #2a2a3f",
    borderRadius: 12,
    padding:      28,
    display:      "flex",
    flexDirection: "column",
    gap:          20,
  },
  dropzone: {
    border:        "1.5px dashed #2a2a3f",
    borderRadius:  8,
    minHeight:     180,
    display:       "flex",
    alignItems:    "center",
    justifyContent: "center",
    cursor:        "pointer",
    transition:    "border-color 0.2s, background 0.2s",
    overflow:      "hidden",
    position:      "relative",
  },
  dropzoneDragging: {
    borderColor: "#6ee7b7",
    background:  "rgba(110,231,183,0.04)",
  },
  dropzoneHasFile: {
    borderColor: "#3a3a5f",
    borderStyle: "solid",
  },
  dropContent: {
    textAlign: "center",
    padding:   24,
  },
  dropIcon: {
    fontSize:     32,
    marginBottom: 12,
    opacity:      0.4,
  },
  dropText: {
    fontSize:     14,
    color:        "#8888a8",
    margin:       "0 0 6px",
  },
  dropHint: {
    fontSize: 11,
    color:    "#555575",
    margin:   0,
  },
  previewWrap: {
    width:    "100%",
    height:   "100%",
    minHeight: 180,
    position: "relative",
  },
  preview: {
    width:      "100%",
    height:     220,
    objectFit:  "cover",
    display:    "block",
  },
  previewOverlay: {
    position:       "absolute",
    inset:          0,
    background:     "rgba(0,0,0,0.5)",
    display:        "flex",
    alignItems:     "center",
    justifyContent: "center",
    opacity:        0,
    transition:     "opacity 0.2s",
  },
  previewLabel: {
    fontSize: 13,
    color:    "#fff",
  },
  fields: {
    display:       "flex",
    flexDirection: "column",
    gap:           14,
  },
  fieldGroup: {
    display:       "flex",
    flexDirection: "column",
    gap:           6,
  },
  label: {
    fontSize:      11,
    letterSpacing: "0.1em",
    color:         "#6666a0",
    textTransform: "uppercase",
  },
  input: {
    background:   "#0a0a14",
    border:       "1px solid #2a2a3f",
    borderRadius: 6,
    padding:      "10px 14px",
    color:        "#e8e8f0",
    fontSize:     14,
    fontFamily:   "'DM Mono', monospace",
    outline:      "none",
    transition:   "border-color 0.2s",
  },
  errorBox: {
    background:   "rgba(239,68,68,0.08)",
    border:       "1px solid rgba(239,68,68,0.3)",
    borderRadius: 6,
    padding:      "10px 14px",
    fontSize:     13,
    color:        "#f87171",
    display:      "flex",
    gap:          8,
    alignItems:   "center",
  },
  errorIcon: {
    fontWeight: 700,
  },
  button: {
    background:    "#6ee7b7",
    color:         "#0a0a14",
    border:        "none",
    borderRadius:  8,
    padding:       "14px 24px",
    fontSize:      14,
    fontWeight:    700,
    fontFamily:    "'DM Mono', monospace",
    letterSpacing: "0.05em",
    cursor:        "pointer",
    transition:    "opacity 0.2s",
  },
  buttonDisabled: {
    opacity: 0.35,
    cursor:  "not-allowed",
  },
  buttonLoading: {
    display:    "flex",
    alignItems: "center",
    gap:        4,
  },
  dots: {
    animation: "pulse 1.2s infinite",
  },
  // Result styles
  result: {
    display:       "flex",
    flexDirection: "column",
    gap:           20,
  },
  successBanner: {
    background:   "rgba(110,231,183,0.06)",
    border:       "1px solid rgba(110,231,183,0.2)",
    borderRadius: 10,
    padding:      "16px 20px",
    display:      "flex",
    gap:          16,
    alignItems:   "center",
  },
  successIcon: {
    width:          36,
    height:         36,
    borderRadius:   "50%",
    background:     "#6ee7b7",
    color:          "#0a0a14",
    display:        "flex",
    alignItems:     "center",
    justifyContent: "center",
    fontWeight:     700,
    fontSize:       16,
    flexShrink:     0,
  },
  successTitle: {
    fontWeight:   600,
    fontSize:     15,
    color:        "#6ee7b7",
    marginBottom: 2,
  },
  successSub: {
    fontSize: 12,
    color:    "#8888a8",
  },
  resultThumb: {
    width:        "100%",
    maxHeight:    220,
    objectFit:    "cover",
    borderRadius: 8,
    border:       "1px solid #2a2a3f",
  },
  dataTable: {
    background:   "#0d0d1a",
    border:       "1px solid #2a2a3f",
    borderRadius: 8,
    overflow:     "hidden",
  },
  dataRow: {
    display:       "flex",
    justifyContent: "space-between",
    alignItems:    "center",
    padding:       "10px 16px",
    borderBottom:  "1px solid #1a1a2f",
    gap:           12,
    flexWrap:      "wrap",
  },
  dataLabel: {
    fontSize:      11,
    letterSpacing: "0.08em",
    color:         "#555575",
    textTransform: "uppercase",
    flexShrink:    0,
  },
  dataValue: {
    fontSize:  13,
    color:     "#c0c0e0",
    textAlign: "right",
    display:   "flex",
    gap:       8,
    alignItems: "center",
  },
  dataMono: {
    fontFamily: "'DM Mono', monospace",
    fontSize:   12,
    color:      "#6ee7b7",
  },
  copyBtn: {
    background:   "transparent",
    border:       "1px solid #2a2a3f",
    borderRadius: 4,
    color:        "#6666a0",
    cursor:       "pointer",
    fontSize:     12,
    padding:      "1px 6px",
    fontFamily:   "inherit",
  },
  warnBox: {
    background:   "rgba(251,191,36,0.06)",
    border:       "1px solid rgba(251,191,36,0.2)",
    borderRadius: 8,
    padding:      "12px 16px",
    display:      "flex",
    flexDirection: "column",
    gap:          6,
  },
  warnRow: {
    fontSize: 13,
    color:    "#fbbf24",
  },
  similarBox: {
    background:   "#0d0d1a",
    border:       "1px solid rgba(251,191,36,0.2)",
    borderRadius: 8,
    padding:      "14px 16px",
  },
  similarTitle: {
    fontSize:     12,
    color:        "#fbbf24",
    marginBottom: 10,
    letterSpacing: "0.05em",
  },
  similarRow: {
    display:      "flex",
    gap:          12,
    padding:      "6px 0",
    borderBottom: "1px solid #1a1a2f",
    fontSize:     13,
    alignItems:   "center",
    flexWrap:     "wrap",
  },
  similarDist: {
    fontSize:     11,
    background:   "rgba(251,191,36,0.15)",
    color:        "#fbbf24",
    borderRadius: 4,
    padding:      "2px 6px",
  },
  similarName: {
    color:  "#c0c0e0",
    flex:   1,
  },
  similarOwner: {
    fontSize: 12,
    color:    "#555575",
  },
  actions: {
    display: "flex",
    gap:     12,
    flexWrap: "wrap",
  },
  actionPrimary: {
    background:    "#6ee7b7",
    color:         "#0a0a14",
    borderRadius:  8,
    padding:       "12px 20px",
    fontSize:      13,
    fontWeight:    700,
    fontFamily:    "'DM Mono', monospace",
    textDecoration: "none",
    display:       "inline-block",
  },
  actionSecondary: {
    background:   "transparent",
    border:       "1px solid #2a2a3f",
    borderRadius: 8,
    padding:      "12px 20px",
    fontSize:     13,
    color:        "#8888a8",
    cursor:       "pointer",
    fontFamily:   "'DM Mono', monospace",
  },
}