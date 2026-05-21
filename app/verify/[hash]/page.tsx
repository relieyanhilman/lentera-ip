import { getRecordByHash } from "@/lib/db"
import { getOnChainRecord, checkConnection } from "@/lib/contract"
import { notFound } from "next/navigation"

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function VerifyPage({
  params,
}: {
  params: { hash: string }
}) {
  const { hash } = await params

  // Validasi format hash
  if (!hash || hash.length !== 64 || !/^[a-f0-9]+$/.test(hash)) {
    notFound()
  }

  // Ambil dari DB lokal
  const dbRecord = getRecordByHash(hash)

  // Ambil dari blockchain (jika node online)
  const conn = await checkConnection()
  const onChainRecord = conn.nodeOnline && conn.contractDeployed
    ? await getOnChainRecord(hash)
    : null

  // Tidak ditemukan di manapun
  if (!dbRecord && !onChainRecord) notFound()

  const title     = dbRecord?.title     ?? onChainRecord?.title  ?? "—"
  const owner     = dbRecord?.owner     ?? onChainRecord?.owner  ?? "—"
  const txHash    = dbRecord?.tx_hash   ?? ""
  const createdAt = dbRecord?.created_at
    ?? (onChainRecord ? Number(onChainRecord.timestamp) * 1000 : 0)

  const inDb      = !!dbRecord
  const inChain   = !!onChainRecord

  return (
    <main style={styles.main}>
      <div style={styles.container}>

        {/* Header */}
        <div style={styles.header}>
          <div style={styles.badge}>SERTIFIKAT KEASLIAN</div>
          <div style={styles.verified}>
            <span style={styles.verifiedIcon}>✓</span>
            <span style={styles.verifiedText}>Karya Terverifikasi</span>
          </div>
        </div>

        {/* Sertifikat utama */}
        <div style={styles.cert}>

          {/* Watermark */}
          <div style={styles.watermark}>VERIFIED</div>

          <div style={styles.certInner}>
            <div style={styles.certTitle}>{title}</div>
            <div style={styles.certOwner}>oleh {owner}</div>
            <div style={styles.certDate}>
              Didaftarkan pada{" "}
              {new Date(createdAt).toLocaleDateString("id-ID", {
                day:   "numeric",
                month: "long",
                year:  "numeric",
                hour:  "2-digit",
                minute: "2-digit",
              })}
            </div>
          </div>

          {/* Hash */}
          <div style={styles.hashSection}>
            <div style={styles.hashLabel}>SHA-256 FINGERPRINT</div>
            <div style={styles.hashValue}>{hash}</div>
          </div>

          {/* Tx hash */}
          {txHash && (
            <div style={styles.txSection}>
              <div style={styles.hashLabel}>BLOCKCHAIN TX</div>
              <div style={styles.txValue}>{txHash}</div>
            </div>
          )}

          {/* Source badges */}
          <div style={styles.sources}>
            <SourceBadge
              label="Database Lokal"
              active={inDb}
            />
            <SourceBadge
              label="Blockchain"
              active={inChain}
            />
          </div>

        </div>

        {/* Detail on-chain */}
        {inChain && onChainRecord && (
          <div style={styles.chainDetail}>
            <div style={styles.chainTitle}>Data On-Chain (Immutable)</div>
            <DataRow label="Owner Address" value={onChainRecord.owner} mono />
            <DataRow label="Timestamp"     value={String(onChainRecord.timestamp)} mono />
            <DataRow label="Judul"         value={onChainRecord.title} />
          </div>
        )}

        {/* Cara verifikasi mandiri */}
        <div style={styles.howto}>
          <div style={styles.howtoTitle}>Cara Verifikasi Mandiri</div>
          <div style={styles.howtoStep}>
            <span style={styles.stepNum}>1</span>
            <span>Hash gambar asli menggunakan SHA-256</span>
          </div>
          <div style={styles.howtoStep}>
            <span style={styles.stepNum}>2</span>
            <span>Bandingkan dengan fingerprint di atas</span>
          </div>
          <div style={styles.howtoStep}>
            <span style={styles.stepNum}>3</span>
            <span>Jika sama → keaslian terbukti secara kriptografis</span>
          </div>
        </div>

        {/* Back */}
        <a href="/upload" style={styles.back}>← Daftarkan Karya Baru</a>

      </div>
    </main>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SourceBadge({ label, active }: { label: string; active: boolean }) {
  return (
    <div style={{
      ...styles.sourceBadge,
      ...(active ? styles.sourceBadgeActive : styles.sourceBadgeInactive),
    }}>
      <span>{active ? "✓" : "✕"}</span>
      <span>{label}</span>
    </div>
  )
}

function DataRow({ label, value, mono = false }: {
  label: string; value: string; mono?: boolean
}) {
  return (
    <div style={styles.dataRow}>
      <span style={styles.dataLabel}>{label}</span>
      <span style={{ ...styles.dataValue, ...(mono ? styles.dataMono : {}) }}>
        {value.length > 40 ? `${value.slice(0, 20)}...${value.slice(-8)}` : value}
      </span>
    </div>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles: Record<string, React.CSSProperties> = {
  main: {
    minHeight:  "100vh",
    background: "#0a0a0f",
    color:      "#e8e8f0",
    fontFamily: "'DM Mono', 'Fira Code', monospace",
    padding:    "40px 16px 80px",
  },
  container: {
    maxWidth: 600,
    margin:   "0 auto",
    display:  "flex",
    flexDirection: "column",
    gap:      24,
  },
  header: {
    display:    "flex",
    alignItems: "center",
    gap:        16,
    flexWrap:   "wrap",
  },
  badge: {
    fontSize:      11,
    letterSpacing: "0.15em",
    color:         "#6ee7b7",
    border:        "1px solid #6ee7b7",
    borderRadius:  4,
    padding:       "3px 10px",
  },
  verified: {
    display:    "flex",
    alignItems: "center",
    gap:        8,
    marginLeft: "auto",
  },
  verifiedIcon: {
    width:          24,
    height:         24,
    borderRadius:   "50%",
    background:     "#6ee7b7",
    color:          "#0a0a14",
    display:        "flex",
    alignItems:     "center",
    justifyContent: "center",
    fontWeight:     700,
    fontSize:       13,
  },
  verifiedText: {
    fontSize:  13,
    color:     "#6ee7b7",
    fontWeight: 600,
  },
  cert: {
    background:   "#13131f",
    border:       "1px solid rgba(110,231,183,0.2)",
    borderRadius: 12,
    padding:      28,
    position:     "relative",
    overflow:     "hidden",
  },
  watermark: {
    position:      "absolute",
    top:           "50%",
    left:          "50%",
    transform:     "translate(-50%, -50%) rotate(-30deg)",
    fontSize:      72,
    fontWeight:    900,
    color:         "rgba(110,231,183,0.04)",
    letterSpacing: "0.2em",
    pointerEvents: "none",
    userSelect:    "none",
    whiteSpace:    "nowrap",
  },
  certInner: {
    marginBottom: 24,
    position:     "relative",
  },
  certTitle: {
    fontSize:     24,
    fontWeight:   700,
    color:        "#f0f0ff",
    marginBottom: 6,
    lineHeight:   1.3,
  },
  certOwner: {
    fontSize:     14,
    color:        "#6ee7b7",
    marginBottom: 8,
  },
  certDate: {
    fontSize: 12,
    color:    "#555575",
  },
  hashSection: {
    background:   "#0a0a14",
    borderRadius: 8,
    padding:      "12px 16px",
    marginBottom: 12,
  },
  txSection: {
    background:   "#0a0a14",
    borderRadius: 8,
    padding:      "12px 16px",
    marginBottom: 16,
  },
  hashLabel: {
    fontSize:      10,
    letterSpacing: "0.15em",
    color:         "#444464",
    marginBottom:  6,
  },
  hashValue: {
    fontFamily:  "'DM Mono', monospace",
    fontSize:    11,
    color:       "#6ee7b7",
    wordBreak:   "break-all",
    lineHeight:  1.6,
  },
  txValue: {
    fontFamily: "'DM Mono', monospace",
    fontSize:   11,
    color:      "#a0a0c8",
    wordBreak:  "break-all",
    lineHeight: 1.6,
  },
  sources: {
    display:  "flex",
    gap:      10,
    flexWrap: "wrap",
  },
  sourceBadge: {
    display:      "flex",
    alignItems:   "center",
    gap:          6,
    borderRadius: 6,
    padding:      "6px 12px",
    fontSize:     12,
    fontWeight:   500,
  },
  sourceBadgeActive: {
    background: "rgba(110,231,183,0.1)",
    border:     "1px solid rgba(110,231,183,0.3)",
    color:      "#6ee7b7",
  },
  sourceBadgeInactive: {
    background: "rgba(255,255,255,0.03)",
    border:     "1px solid #2a2a3f",
    color:      "#444464",
  },
  chainDetail: {
    background:   "#0d0d1a",
    border:       "1px solid #2a2a3f",
    borderRadius: 10,
    overflow:     "hidden",
    padding:      "16px 20px",
    display:      "flex",
    flexDirection: "column",
    gap:          2,
  },
  chainTitle: {
    fontSize:      11,
    letterSpacing: "0.1em",
    color:         "#444464",
    textTransform: "uppercase",
    marginBottom:  10,
  },
  dataRow: {
    display:        "flex",
    justifyContent: "space-between",
    padding:        "8px 0",
    borderBottom:   "1px solid #1a1a2f",
    gap:            12,
    flexWrap:       "wrap",
  },
  dataLabel: {
    fontSize:      11,
    color:         "#555575",
    letterSpacing: "0.05em",
  },
  dataValue: {
    fontSize:  13,
    color:     "#c0c0e0",
    textAlign: "right",
  },
  dataMono: {
    fontFamily: "'DM Mono', monospace",
    fontSize:   11,
    color:      "#6ee7b7",
  },
  howto: {
    background:   "#0d0d1a",
    border:       "1px solid #2a2a3f",
    borderRadius: 10,
    padding:      "18px 20px",
    display:      "flex",
    flexDirection: "column",
    gap:          10,
  },
  howtoTitle: {
    fontSize:      11,
    letterSpacing: "0.1em",
    color:         "#444464",
    textTransform: "uppercase",
    marginBottom:  4,
  },
  howtoStep: {
    display:    "flex",
    gap:        12,
    alignItems: "flex-start",
    fontSize:   13,
    color:      "#8888a8",
    lineHeight: 1.6,
  },
  stepNum: {
    background:     "rgba(110,231,183,0.1)",
    color:          "#6ee7b7",
    borderRadius:   "50%",
    width:          20,
    height:         20,
    display:        "flex",
    alignItems:     "center",
    justifyContent: "center",
    fontSize:       11,
    fontWeight:     700,
    flexShrink:     0,
  },
  back: {
    fontSize:       13,
    color:          "#444464",
    textDecoration: "none",
    display:        "inline-block",
  },
}