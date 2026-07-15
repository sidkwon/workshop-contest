"use client";

import { useSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import Navigation from "@/components/Navigation";
import styles from "@/styles/components.module.css";

export default function LoginPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/");
    }
  }, [status, router]);

  if (status === "loading" || status === "authenticated") {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}>
        <p style={{ color: "var(--text-secondary)", fontSize: "1.1rem" }}>인증 정보를 확인하는 중...</p>
      </div>
    );
  }

  return (
    <>
      <Navigation />
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", flexGrow: 1, padding: "2rem" }}>
        <div 
          className="glass-panel" 
          style={{ 
            maxWidth: "480px", 
            width: "100%", 
            padding: "3rem 2rem", 
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            alignItems: "center"
          }}
        >
          <span style={{ fontSize: "3.5rem", marginBottom: "1rem", display: "inline-block" }}>🚀</span>
          <h2 style={{ fontSize: "1.75rem", marginBottom: "1rem" }}>Gemini Enterprise 워크샵</h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem", lineHeight: 1.6, marginBottom: "2rem" }}>
            워크샵 과제로 제출할 어플리케이션/에이전트 결과물을 등록하고,<br />
            다른 참가자들의 기발한 작업물에 투표하세요!
          </p>
          <button 
            onClick={() => signIn("google", { callbackUrl: "/" })}
            className={`${styles.btn} ${styles.btnPrimary}`}
            style={{ width: "100%", padding: "0.8rem", fontSize: "1rem", display: "flex", justifyContent: "center", gap: "0.75rem" }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12.24 10.285V13.4h6.887C18.2 15.614 15.645 18 12.24 18c-3.86 0-7-3.14-7-7s3.14-7 7-7c1.78 0 3.42.67 4.67 1.765l2.482-2.48C17.66 1.7 15.11 1 12.24 1 6.64 1 2 5.64 2 11.24s4.64 10.24 10.24 10.24c5.79 0 10.24-4.08 10.24-10.24 0-.69-.08-1.36-.22-1.955H12.24z"/>
            </svg>
            Google Workspace 계정으로 로그인
          </button>
        </div>
      </div>
    </>
  );
}
