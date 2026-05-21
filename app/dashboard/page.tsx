import { getAllRecords, getTotalCount } from "@/lib/db"

// ─── Page (Server Component) ──────────────────────────────────────────────────

export default function DashboardPage() {
  const records = getAllRecords()
  const total   = getTotalCount()

  return (
    <main style={styles.main}>
      <div style={styles.container}>

        {/* Header */}
        <div style={styles.header}>
          <div>
            <div style={styles.badge}>DASHBOARD</div>
            <h1 style={styles.title}>Karya Terdaftar</h1>
          </div>
          <div style={styles.statBox}>
            <div style={styles.statNum}>{total}</div>
            <div style={styles.statLabel}>Total Karya</div>
          </div>
        </div>

        {/* Empty state */}
        {records.length === 0 && (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>◇</div>
            <div style={styles.emptyText}>Belum ada karya yang terdaftar.</div>
            <a href="/upload" style={styles.emptyAction}>
              Daftarkan karya pertama →
            </a>
          </div>
        )}

        {/* Table */}
        {records.length > 0 && (
          <div style={styles.tableWrap}>
            <div style={styles.tableHeader}>
              <span style={{ flex: 3 }}>Karya</span>
              <span style={{ flex: 2 }}>Pemilik</span>
              <span style={{ flex: 2 }}>Waktu</span>
              <span style={{ flex: 1 }}>Status</span>
              <span style={{ flex: 1 }}></span>
            </div>

            {records.map(record => (
              <div key={record.sha256} style={styles.tableRow}>

                {/* Karya */}
                <div style={{ flex: 3, minWidth: 0 }}>
                  <div style={styles.recordTitle}>{record.title}</div>
                  <div style={styles.recordHash}>
                    {record.sha256.slice(0, 12)}...{record.sha256.slice(-6)}
                  </div>
                </div>

                {/* Pemilik */}
                <div style={{ flex: 2, minWidth: 0 }}>
                  <div style={styles.recordOwner}>{record.owner}</div>
                </div>

                {/* Waktu */}
                <div style={{ flex: 2, minWidth: 0 }}>
                  <div style={styles.recordDate}>
                    {new Date(record.created_at).toLocaleDateString("id-ID", {
                      day:   "numeric",
                      month: "short",
                      year:  "numeric",
                    })}
                  </div>
                  <div style={styles.recordTime}>
                    {new Date(record.created_at).toLocaleTimeString("id-ID", {
                      hour:   "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>

                {/* Status */}
                <div style={{ flex: 1 }}>
                  <span style={{
                    ...styles.statusBadge,
                    ...(record.tx_hash
                      ? styles.statusOnChain
                      : styles.statusLocal),
                  }}>
                    {record.tx_hash ? "on-chain" : "lokal"}
                  </span>
                </div>

                {/* Action */}
                <div style={{ flex: 1, textAlign: "right" }}>
                  <a
                    href={`/verify/${record.sha256}`}
                    style={styles.viewBtn}
                  >
                    Lihat →
                  </a>
                </div>

              </div>
            ))}
          </div>
        )}

        {/* CTA */}
        <div style={styles.cta}>
          <a href="/upload" style={styles.ctaBtn}>+ Daftarkan Karya Baru</a>
        </div>

      </div>
    </main>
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
    maxWidth: 900,
    margin:   "0 auto",
    display:  "flex",
    flexDirection: "column",
    gap:      28,
  },
  header: {
    display:        "flex",
    justifyContent: "space-between",
    alignItems:     "flex-end",
    flexWrap:       "wrap",
    gap:            16,
  },
  badge: {
    fontSize:      11,
    letterSpacing: "0.15em",
    color:         "#6ee7b7",
    border:        "1px solid #6ee7b7",
    borderRadius:  4,
    padding:       "3px 10px",
    display:       "inline-block",
    marginBottom:  12,
  },
  title: {
    fontSize:     32,
    fontWeight:   700,
    margin:       0,
    letterSpacing: "-0.02em",
    color:        "#f0f0ff",
  },
  statBox: {
    background:   "#13131f",
    border:       "1px solid #2a2a3f",
    borderRadius: 10,
    padding:      "14px 24px",
    textAlign:    "center",
  },
  statNum: {
    fontSize:   28,
    fontWeight: 700,
    color:      "#6ee7b7",
    lineHeight: 1,
  },
  statLabel: {
    fontSize:   11,
    color:      "#555575",
    marginTop:  4,
    letterSpacing: "0.08em",
  },
  empty: {
    background:     "#13131f",
    border:         "1px dashed #2a2a3f",
    borderRadius:   12,
    padding:        60,
    textAlign:      "center",
    display:        "flex",
    flexDirection:  "column",
    alignItems:     "center",
    gap:            16,
  },
  emptyIcon: {
    fontSize: 40,
    color:    "#2a2a3f",
  },
  emptyText: {
    fontSize: 14,
    color:    "#555575",
  },
  emptyAction: {
    fontSize:       13,
    color:          "#6ee7b7",
    textDecoration: "none",
  },
  tableWrap: {
    background:   "#13131f",
    border:       "1px solid #2a2a3f",
    borderRadius: 10,
    overflow:     "hidden",
  },
  tableHeader: {
    display:       "flex",
    gap:           12,
    padding:       "10px 20px",
    background:    "#0d0d1a",
    borderBottom:  "1px solid #2a2a3f",
    fontSize:      10,
    letterSpacing: "0.12em",
    color:         "#444464",
    textTransform: "uppercase",
  },
  tableRow: {
    display:      "flex",
    gap:          12,
    padding:      "16px 20px",
    borderBottom: "1px solid #1a1a2f",
    alignItems:   "center",
    transition:   "background 0.15s",
  },
  recordTitle: {
    fontSize:     14,
    color:        "#e0e0f8",
    fontWeight:   500,
    marginBottom: 4,
    overflow:     "hidden",
    textOverflow: "ellipsis",
    whiteSpace:   "nowrap",
  },
  recordHash: {
    fontFamily: "'DM Mono', monospace",
    fontSize:   11,
    color:      "#444464",
  },
  recordOwner: {
    fontSize:     13,
    color:        "#8888a8",
    overflow:     "hidden",
    textOverflow: "ellipsis",
    whiteSpace:   "nowrap",
  },
  recordDate: {
    fontSize:     13,
    color:        "#8888a8",
  },
  recordTime: {
    fontSize: 11,
    color:    "#444464",
    marginTop: 2,
  },
  statusBadge: {
    display:      "inline-block",
    fontSize:     10,
    letterSpacing: "0.08em",
    padding:      "3px 8px",
    borderRadius: 4,
    fontWeight:   500,
  },
  statusOnChain: {
    background: "rgba(110,231,183,0.1)",
    color:      "#6ee7b7",
    border:     "1px solid rgba(110,231,183,0.2)",
  },
  statusLocal: {
    background: "rgba(255,255,255,0.04)",
    color:      "#555575",
    border:     "1px solid #2a2a3f",
  },
  viewBtn: {
    fontSize:       12,
    color:          "#6666a0",
    textDecoration: "none",
    padding:        "4px 10px",
    border:         "1px solid #2a2a3f",
    borderRadius:   6,
    display:        "inline-block",
    transition:     "color 0.15s",
  },
  cta: {
    display: "flex",
    justifyContent: "flex-end",
  },
  ctaBtn: {
    background:     "#6ee7b7",
    color:          "#0a0a14",
    borderRadius:   8,
    padding:        "12px 20px",
    fontSize:       13,
    fontWeight:     700,
    textDecoration: "none",
    display:        "inline-block",
    letterSpacing:  "0.03em",
  },
}