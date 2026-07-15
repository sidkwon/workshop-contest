"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signIn, signOut } from "next-auth/react";
import { useState, useEffect } from "react";
import styles from "@/styles/components.module.css";
import { isAdmin } from "@/lib/admin";

export default function Navigation() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [showEmailTooltip, setShowEmailTooltip] = useState(false);

  useEffect(() => {
    if (!showEmailTooltip) return;
    const handleOutsideClick = () => {
      setShowEmailTooltip(false);
    };
    window.addEventListener("click", handleOutsideClick);
    return () => {
      window.removeEventListener("click", handleOutsideClick);
    };
  }, [showEmailTooltip]);

  return (
    <nav className={styles.navbar}>
      <div className={`${styles.navContainer} container`}>
        <Link href="/" className={styles.logo}>
          <span>🚀</span> Gemini Enterprise Workshop
        </Link>
        <ul className={styles.navMenu}>
          <li>
            <Link
              href="/"
              className={`${styles.navLink} ${
                pathname === "/" ? styles.navLinkActive : ""
              }`}
            >
              갤러리 & 리더보드
            </Link>
          </li>
          <li>
            <Link
              href="/register"
              className={`${styles.navLink} ${
                pathname === "/register" ? styles.navLinkActive : ""
              }`}
            >
              결과물 등록하기
            </Link>
          </li>
          {isAdmin(session?.user?.email) && (
            <li>
              <Link
                href="/admin/report"
                className={`${styles.navLink} ${
                  pathname === "/admin/report" ? styles.navLinkActive : ""
                }`}
                style={{ color: "#f43f5e", fontWeight: "700" }}
              >
                👑 관리자 리포트
              </Link>
            </li>
          )}
        </ul>
        <div className={styles.authBlock}>
          {session?.user ? (
            <div className={styles.profile} style={{ position: "relative" }}>
              {session.user.image && (
                <img
                  src={session.user.image}
                  alt={session.user.name || "User profile"}
                  className={styles.avatar}
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowEmailTooltip(!showEmailTooltip);
                  }}
                  style={{ cursor: "pointer" }}
                />
              )}
              {showEmailTooltip && (
                <div 
                  className={styles.emailTooltip}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div style={{ fontWeight: "bold", fontSize: "0.72rem", color: "#c084fc", marginBottom: "0.2rem" }}>계정 이메일</div>
                  <div style={{ fontSize: "0.8rem", color: "#fff", wordBreak: "break-all" }}>{session.user.email}</div>
                </div>
              )}
              <span className={styles.username}>
                {session.user.name || "참석자"}
              </span>
              <button
                onClick={() => signOut({ callbackUrl: "/" })}
                className={`${styles.btn} ${styles.btnSecondary}`}
                style={{ padding: "0.4rem 0.8rem", borderRadius: "8px" }}
              >
                로그아웃
              </button>
            </div>
          ) : (
            <button
              onClick={() => signIn("google")}
              className={`${styles.btn} ${styles.btnPrimary}`}
            >
              구글 로그인
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
