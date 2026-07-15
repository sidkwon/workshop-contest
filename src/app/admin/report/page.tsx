"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Navigation from "@/components/Navigation";
import styles from "@/styles/components.module.css";
import { isAdmin } from "@/lib/admin";

interface Submission {
  id: string;
  userId: string;
  title: string;
  summary: string;
  screenshots: string;
  hashtags?: string;
  createdAt: string;
  user: { name: string | null; image: string | null };
  votes: { userId: string }[];
  score?: number | null;
  evaluationReason?: string | null;
}

export default function AdminReportPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
      return;
    }
    if (status === "authenticated") {
      if (!isAdmin(session?.user?.email)) {
        alert("관리자(sinjoongk@google.com, admin@sinjoongk.altostrat.com) 전용 메뉴입니다.");
        router.replace("/");
        return;
      }
      fetchSubmissions();
    }
  }, [status, session, router]);

  const fetchSubmissions = async () => {
    try {
      const res = await fetch("/api/admin/report-data");
      if (res.ok) {
        const data = await res.json();
        setSubmissions(data);
      }
    } catch (err) {
      console.error("Failed to fetch admin report data:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadCsv = () => {
    window.location.href = "/api/admin/export";
  };

  if (status === "loading" || loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}>
        <p style={{ color: "var(--text-secondary)" }}>관리자 데이터를 불러오는 중...</p>
      </div>
    );
  }

  const sorted = [...submissions].sort((a, b) => {
    const voteDiff = (b.votes?.length || 0) - (a.votes?.length || 0);
    if (voteDiff !== 0) return voteDiff;
    return (b.score || 0) - (a.score || 0);
  });

  return (
    <>
      <Navigation />
      <main className="container" style={{ padding: "2.5rem 1rem" }}>
        <div className="glass-panel" style={{ padding: "2rem", marginBottom: "2rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
            <div>
              <h1 style={{ fontSize: "1.75rem", marginBottom: "0.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                👑 관리자 워크샵 결과 종합 리포트
              </h1>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem" }}>
                총 <strong style={{ color: "#fff" }}>{submissions.length}개</strong>의 결과물이 등록되어 있습니다. Excel 호환 CSV 파일로 전체 내용을 내보낼 수 있습니다.
              </p>
            </div>
            <button
              onClick={handleDownloadCsv}
              className={`${styles.btn} ${styles.btnPrimary}`}
              style={{ padding: "0.8rem 1.5rem", fontSize: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              📥 전체 결과 CSV (Excel) 다운로드
            </button>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: "1.5rem", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.9rem" }}>
            <thead>
              <tr style={{ borderBottom: "2px solid var(--border-color)", color: "var(--text-muted)" }}>
                <th style={{ padding: "1rem 0.5rem" }}>순위</th>
                <th style={{ padding: "1rem 0.5rem" }}>프로젝트명</th>
                <th style={{ padding: "1rem 0.5rem" }}>제출자</th>
                <th style={{ padding: "1rem 0.5rem" }}>이메일</th>
                <th style={{ padding: "1rem 0.5rem" }}>Gemini 평점</th>
                <th style={{ padding: "1rem 0.5rem" }}>득표수</th>
                <th style={{ padding: "1rem 0.5rem" }}>등록 일시</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((sub, idx) => (
                <tr key={sub.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", transition: "background 0.2s" }}>
                  <td style={{ padding: "1rem 0.5rem", fontWeight: "700", color: "var(--accent-purple)" }}>{idx + 1}</td>
                  <td style={{ padding: "1rem 0.5rem", fontWeight: "600", color: "#fff" }}>{sub.title}</td>
                  <td style={{ padding: "1rem 0.5rem" }}>{sub.user?.name || "참석자"}</td>
                  <td style={{ padding: "1rem 0.5rem", color: "var(--text-secondary)" }}>{sub.userId}</td>
                  <td style={{ padding: "1rem 0.5rem" }}>
                    {sub.score !== undefined && sub.score !== null ? (
                      <span style={{ color: "#c084fc", fontWeight: "700" }}>{sub.score.toFixed(1)}</span>
                    ) : "N/A"}
                  </td>
                  <td style={{ padding: "1rem 0.5rem" }}>👍 {sub.votes?.length || 0}</td>
                  <td style={{ padding: "1rem 0.5rem", color: "var(--text-muted)", fontSize: "0.8rem" }}>
                    {new Date(sub.createdAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
                  </td>
                </tr>
              ))}
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ padding: "3rem", textAlign: "center", color: "var(--text-secondary)" }}>
                    아직 등록된 워크샵 결과물이 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
