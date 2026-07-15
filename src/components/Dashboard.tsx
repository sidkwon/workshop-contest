"use client";

import { useState, useEffect } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import styles from "@/styles/components.module.css";

interface User {
  name: string | null;
  image: string | null;
}

interface Vote {
  userId: string;
  submissionId: string;
}

interface Submission {
  id: string;
  userId: string;
  title: string;
  summary: string;
  rawChatLog: string;
  screenshots: string; // JSON string of string[]
  hashtags?: string;    // JSON string of string[]
  createdAt: Date;
  user: User;
  votes: Vote[];
  score?: number | null;
  evaluationReason?: string | null;
}

interface DashboardProps {
  initialSubmissions: Submission[];
  currentUserId: string | null;
  initialUserVotes: string[]; // submission IDs this user voted for
}

export default function Dashboard({
  initialSubmissions,
  currentUserId,
  initialUserVotes,
}: DashboardProps) {
  const router = useRouter();
  const [submissions, setSubmissions] = useState<Submission[]>(initialSubmissions);
  const [userVotes, setUserVotes] = useState<string[]>(initialUserVotes);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [viewingSubmission, setViewingSubmission] = useState<Submission | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);

  // Sync state with props when parent server component re-renders
  useEffect(() => {
    setSubmissions(initialSubmissions);
  }, [initialSubmissions]);

  useEffect(() => {
    setUserVotes(initialUserVotes);
  }, [initialUserVotes]);

  // Periodically refresh page data every 10 seconds in the background
  useEffect(() => {
    const interval = setInterval(() => {
      router.refresh();
    }, 10000);
    return () => clearInterval(interval);
  }, [router]);

  // Hashtag filter state
  const [selectedHashtag, setSelectedHashtag] = useState<string | null>(null);

  // Extract unique hashtags across all submissions
  const allHashtags = Array.from(
    new Set(
      submissions.flatMap((sub) => {
        try {
          return JSON.parse(sub.hashtags || "[]") as string[];
        } catch {
          return [];
        }
      })
    )
  );

  // Filter submissions by selected hashtag
  const filteredSubmissions = selectedHashtag
    ? submissions.filter((sub) => {
        try {
          const tags = JSON.parse(sub.hashtags || "[]") as string[];
          return tags.includes(selectedHashtag);
        } catch {
          return false;
        }
      })
    : submissions;

  // Edit Submission state
  const [editingSubmission, setEditingSubmission] = useState<Submission | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSummary, setEditSummary] = useState("");
  const [editScreenshots, setEditScreenshots] = useState<string[]>([]);
  const [newScreenshots, setNewScreenshots] = useState<File[]>([]);
  const [newPreviews, setNewPreviews] = useState<string[]>([]);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const handleOpenEdit = (sub: Submission) => {
    setEditingSubmission(sub);
    setEditTitle(sub.title);
    setEditSummary(sub.summary);
    try {
      setEditScreenshots(JSON.parse(sub.screenshots));
    } catch (e) {
      setEditScreenshots([]);
    }
    setNewScreenshots([]);
    setNewPreviews([]);
    setEditError(null);
  };

  const handleEditFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const filesArray = Array.from(e.target.files);

    if (editScreenshots.length + newScreenshots.length + filesArray.length > 3) {
      setEditError("⚠️ 스크린샷은 최대 3개까지만 등록할 수 있습니다.");
      return;
    }

    setEditError(null);

    for (const file of filesArray) {
      if (file.size > 5 * 1024 * 1024) {
        setEditError("각 스크린샷 파일 크기는 최대 5MB를 초과할 수 없습니다.");
        return;
      }
      const allowedMimes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
      if (!allowedMimes.includes(file.type)) {
        setEditError("PNG, JPG, JPEG, WEBP 형식의 이미지만 업로드 가능합니다.");
        return;
      }
    }

    const updatedNewScreenshots = [...newScreenshots, ...filesArray];
    const updatedNewPreviews = updatedNewScreenshots.map((file) => URL.createObjectURL(file));

    setNewScreenshots(updatedNewScreenshots);
    setNewPreviews(updatedNewPreviews);
  };

  const handleRemoveExistingScreenshot = (url: string) => {
    setEditScreenshots(editScreenshots.filter((item) => item !== url));
  };

  const handleRemoveNewScreenshot = (index: number) => {
    URL.revokeObjectURL(newPreviews[index]);
    setNewScreenshots(newScreenshots.filter((_, i) => i !== index));
    setNewPreviews(newPreviews.filter((_, i) => i !== index));
  };

  const handleSaveEdit = async () => {
    if (!editingSubmission) return;
    if (!editTitle.trim()) {
      setEditError("프로젝트 제목을 입력해 주세요.");
      return;
    }
    if (!editSummary.trim()) {
      setEditError("프로젝트 설명을 입력해 주세요.");
      return;
    }

    setIsSavingEdit(true);
    setEditError(null);

    try {
      const formData = new FormData();
      formData.append("title", editTitle);
      formData.append("summary", editSummary);
      formData.append("existingScreenshots", JSON.stringify(editScreenshots));

      newScreenshots.forEach((file) => {
        formData.append("screenshots", file);
      });

      const response = await fetch(`/api/submissions/${editingSubmission.id}`, {
        method: "PATCH",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "수정 중 오류가 발생했습니다.");
      }

      const updatedSubmissions = submissions.map((sub) => {
        if (sub.id === editingSubmission.id) {
          return {
            ...sub,
            title: data.submission.title,
            summary: data.submission.summary,
            screenshots: data.submission.screenshots,
            score: data.submission.score,
            evaluationReason: data.submission.evaluationReason,
          };
        }
        return sub;
      });

      setSubmissions(updatedSubmissions);
      setEditingSubmission(null);
    } catch (err: any) {
      setEditError(err.message || "수정에 실패했습니다.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDelete = async (submissionId: string) => {
    if (!confirm("정말로 이 결과물을 삭제하시겠습니까? 관련 투표도 모두 함께 삭제됩니다.")) {
      return;
    }

    try {
      const response = await fetch(`/api/submissions/${submissionId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "삭제 중 오류가 발생했습니다.");
      }

      setSubmissions(submissions.filter((sub) => sub.id !== submissionId));
    } catch (err: any) {
      alert(err.message || "삭제에 실패했습니다.");
    }
  };

  // Compute leaderboard sorted by vote count in descending order
  const leaderboardSubmissions = [...submissions].sort(
    (a, b) => b.votes.length - a.votes.length
  );

  // Handle vote cast/removal toggle
  const handleVoteToggle = async (submissionId: string) => {
    if (!currentUserId) {
      // Prompt sign in if guest
      signIn("google");
      return;
    }

    setVoteError(null);

    const submission = submissions.find((s) => s.id === submissionId);
    if (submission && submission.userId === currentUserId) {
      setVoteError("⚠️ 본인이 등록한 결과물에는 투표할 수 없습니다.");
      return;
    }

    const hasVoted = userVotes.includes(submissionId);

    if (!hasVoted && userVotes.length >= 3) {
      setVoteError("⚠️ 투표는 최대 3개까지만 가능합니다. 다른 투표를 취소하고 다시 시도해 주세요.");
      return;
    }

    // Optimistic Update
    const updatedUserVotes = hasVoted
      ? userVotes.filter((id) => id !== submissionId)
      : [...userVotes, submissionId];

    const updatedSubmissions = submissions.map((sub) => {
      if (sub.id === submissionId) {
        return {
          ...sub,
          votes: hasVoted
            ? sub.votes.filter((v) => v.userId !== currentUserId)
            : [...sub.votes, { userId: currentUserId, submissionId }],
        };
      }
      return sub;
    });

    setUserVotes(updatedUserVotes);
    setSubmissions(updatedSubmissions);

    try {
      const response = await fetch("/api/vote", {
        method: hasVoted ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "투표 처리에 실패했습니다.");
      }
    } catch (err: any) {
      // Revert optimistic update on failure
      setVoteError(err.message || "서버 통신 실패로 투표가 유실되었습니다.");
      setUserVotes(initialUserVotes);
      setSubmissions(initialSubmissions);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "2rem", padding: "2rem 0" }}>
      
      {/* Top Banner Alert for Errors */}
      {voteError && (
        <div
          style={{
            background: "rgba(244, 63, 94, 0.15)",
            border: "1px solid var(--accent-error)",
            color: "var(--text-primary)",
            padding: "1rem",
            borderRadius: "12px",
            fontSize: "0.95rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            animation: "slideUp 0.3s ease"
          }}
        >
          <span>{voteError}</span>
          <button 
            onClick={() => setVoteError(null)}
            style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: "1.2rem" }}
          >
            ×
          </button>
        </div>
      )}

      {/* Two Column Layout: Gallery (Left) & Leaderboard (Right) */}
      <div className={styles.responsiveGrid}>
        
        {/* Left Column: Gallery */}
        <div>
          <h2 style={{ fontSize: "1.5rem", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            🎨 참가 결과물 갤러리 <span style={{ fontSize: "0.9rem", color: "var(--text-secondary)", fontWeight: "normal" }}>({submissions.length}개 등록됨)</span>
          </h2>

          {/* Hashtag Filter Pills */}
          {allHashtags.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1.5rem", animation: "slideUp 0.3s ease" }}>
              <button
                onClick={() => setSelectedHashtag(null)}
                style={{
                  background: !selectedHashtag ? "var(--accent-purple)" : "rgba(255, 255, 255, 0.05)",
                  color: !selectedHashtag ? "#fff" : "var(--text-secondary)",
                  border: `1px solid ${!selectedHashtag ? "var(--accent-purple)" : "var(--border-color)"}`,
                  borderRadius: "20px",
                  padding: "0.4rem 1rem",
                  fontSize: "0.85rem",
                  fontWeight: "600",
                  cursor: "pointer",
                  transition: "all 0.2s"
                }}
              >
                전체보기
              </button>
              {allHashtags.map((tag) => {
                const isActive = selectedHashtag === tag;
                return (
                  <button
                    key={tag}
                    onClick={() => setSelectedHashtag(tag)}
                    style={{
                      background: isActive ? "var(--accent-purple)" : "rgba(255, 255, 255, 0.03)",
                      color: isActive ? "#fff" : "var(--text-secondary)",
                      border: `1px solid ${isActive ? "var(--accent-purple)" : "var(--border-color)"}`,
                      borderRadius: "20px",
                      padding: "0.4rem 1rem",
                      fontSize: "0.85rem",
                      fontWeight: "600",
                      cursor: "pointer",
                      transition: "all 0.2s"
                    }}
                    onMouseOver={(e) => {
                      if (!isActive) e.currentTarget.style.borderColor = "var(--accent-purple)";
                    }}
                    onMouseOut={(e) => {
                      if (!isActive) e.currentTarget.style.borderColor = "var(--border-color)";
                    }}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          )}
          
          {filteredSubmissions.length === 0 ? (
            <div 
              className="glass-panel" 
              style={{ padding: "4rem 2rem", textAlign: "center", color: "var(--text-secondary)" }}
            >
              <span style={{ fontSize: "2.5rem", display: "block", marginBottom: "1rem" }}>💤</span>
              {selectedHashtag ? "해당 해시태그의 결과물이 없습니다." : "등록된 결과물이 아직 없습니다. 가장 먼저 등록해 보세요!"}
            </div>
          ) : (
            <div className={styles.galleryGrid}>
              {filteredSubmissions.map((sub) => {
                const isVoted = userVotes.includes(sub.id);
                let screenshotUrls: string[] = [];
                try {
                  screenshotUrls = JSON.parse(sub.screenshots);
                } catch (e) {
                  screenshotUrls = [];
                }

                let hashtagsList: string[] = [];
                try {
                  hashtagsList = JSON.parse(sub.hashtags || "[]");
                } catch (e) {
                  hashtagsList = [];
                }

                return (
                  <div key={sub.id} className={`${styles.card} glass-panel`}>
                    <div className={styles.cardHeader} style={{ position: "relative", width: "100%" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", width: "100%", gap: "1rem" }}>
                        <h3 
                          className={styles.projectTitle}
                          onClick={() => setViewingSubmission(sub)}
                          style={{ cursor: "pointer", transition: "color 0.2s", textDecoration: "underline", textDecorationColor: "rgba(192, 132, 252, 0.4)", textUnderlineOffset: "4px" }}
                          onMouseOver={(e) => (e.currentTarget.style.color = "var(--accent-purple)")}
                          onMouseOut={(e) => (e.currentTarget.style.color = "")}
                          title="클릭하여 데이터 및 이미지 미리보기"
                        >
                          {sub.title}
                        </h3>
                        {currentUserId === sub.userId && (
                          <div style={{ display: "flex", gap: "0.5rem", flexShrink: 0 }}>
                            <button
                              onClick={() => handleOpenEdit(sub)}
                              style={{
                                background: "rgba(255, 255, 255, 0.05)",
                                border: "1px solid var(--border-color)",
                                color: "var(--text-secondary)",
                                padding: "0.3rem 0.6rem",
                                borderRadius: "6px",
                                fontSize: "0.8rem",
                                cursor: "pointer",
                                transition: "all 0.2s"
                              }}
                              onMouseOver={(e) => (e.currentTarget.style.color = "var(--accent-purple)")}
                              onMouseOut={(e) => (e.currentTarget.style.color = "var(--text-secondary)")}
                            >
                              수정
                            </button>
                            <button
                              onClick={() => handleDelete(sub.id)}
                              style={{
                                background: "rgba(244, 63, 94, 0.05)",
                                border: "1px solid rgba(244, 63, 94, 0.15)",
                                color: "var(--accent-error)",
                                padding: "0.3rem 0.6rem",
                                borderRadius: "6px",
                                fontSize: "0.8rem",
                                cursor: "pointer",
                                transition: "all 0.2s"
                              }}
                              onMouseOver={(e) => {
                                e.currentTarget.style.background = "rgba(244, 63, 94, 0.15)";
                              }}
                              onMouseOut={(e) => {
                                e.currentTarget.style.background = "rgba(244, 63, 94, 0.05)";
                              }}
                            >
                              삭제
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className={styles.projectMeta}>
                      <img
                        src={sub.user.image || "/default-avatar.png"}
                        alt={sub.user.name || "User Avatar"}
                        className={styles.metaAvatar}
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = 
                            "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='%2364748b'><circle cx='12' cy='12' r='10'/></svg>";
                        }}
                      />
                      <span className={styles.metaName}>
                        {sub.user.name || "참석자"}
                      </span>
                    </div>

                    <p className={styles.summary}>{sub.summary}</p>

                    {/* Hashtags display */}
                    {hashtagsList.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginBottom: "1.25rem" }}>
                        {hashtagsList.map((tag) => {
                          const isSelected = selectedHashtag === tag;
                          return (
                            <span
                              key={tag}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedHashtag(isSelected ? null : tag);
                              }}
                              style={{
                                fontSize: "0.75rem",
                                background: isSelected ? "rgba(139, 92, 246, 0.25)" : "rgba(255, 255, 255, 0.05)",
                                color: isSelected ? "var(--accent-purple)" : "var(--text-secondary)",
                                border: `1px solid ${isSelected ? "var(--accent-purple)" : "rgba(255, 255, 255, 0.08)"}`,
                                padding: "0.2rem 0.6rem",
                                borderRadius: "20px",
                                cursor: "pointer",
                                fontWeight: "600",
                                transition: "all 0.2s"
                              }}
                              onMouseOver={(e) => {
                                if (!isSelected) e.currentTarget.style.borderColor = "var(--accent-purple)";
                              }}
                              onMouseOut={(e) => {
                                if (!isSelected) e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.08)";
                              }}
                              title="이 해시태그로 필터링"
                            >
                              {tag}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {/* Screenshots previews */}
                    {screenshotUrls.length > 0 && (
                      <div className={styles.screenshotsContainer}>
                        {screenshotUrls.map((url, idx) => (
                          <img
                            key={idx}
                            src={url}
                            alt={`Screenshot ${idx + 1}`}
                            className={styles.screenshotThumb}
                            onClick={() => setActiveImage(url)}
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = 
                                "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 24 24' fill='%2364748b'><rect width='24' height='24' fill='%231e293b'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='8'>No Image</text></svg>";
                            }}
                          />
                        ))}
                      </div>
                    )}

                    <div className={styles.cardFooter}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                        <button
                          onClick={() => handleVoteToggle(sub.id)}
                          disabled={currentUserId === sub.userId}
                          className={`${styles.voteButton} ${
                            isVoted ? styles.voteButtonActive : ""
                          }`}
                          style={currentUserId === sub.userId ? { cursor: "not-allowed", opacity: 0.5 } : {}}
                          title={currentUserId === sub.userId ? "본인이 등록한 결과물에는 투표할 수 없습니다" : (isVoted ? "투표 취소" : "투표하기")}
                        >
                          👍 <span className={styles.voteCount}>{sub.votes.length}</span>
                        </button>
                        {sub.score !== undefined && sub.score !== null && (
                          <div className={styles.tooltipWrapper}>
                            <div 
                              style={{ 
                                display: "flex", 
                                alignItems: "center", 
                                gap: "0.25rem", 
                                background: "rgba(139, 92, 246, 0.1)", 
                                border: "1px solid rgba(139, 92, 246, 0.25)",
                                padding: "0.25rem 0.6rem",
                                borderRadius: "20px",
                                fontSize: "0.8rem",
                                fontWeight: "600",
                                color: "#c084fc"
                              }}
                            >
                              <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: "14px", height: "14px", marginRight: "1px" }}>
                                <path d="M12 3c0 4.97-4.03 9-9 9 4.97 0 9 4.03 9 9 0-4.97 4.03-9 9-9-4.97 0-9-4.03-9-9z" fill="url(#geminiGrad)" />
                                <defs>
                                  <linearGradient id="geminiGrad" x1="3" y1="12" x2="21" y2="12" gradientUnits="userSpaceOnUse">
                                    <stop stopColor="#3877ee" />
                                    <stop offset="0.5" stopColor="#8c5af4" />
                                    <stop offset="1" stopColor="#f17a5b" />
                                  </linearGradient>
                                </defs>
                              </svg>
                              <span style={{ color: "#fff", fontWeight: "700" }}>{sub.score.toFixed(1)}</span>
                            </div>
                            <div className={styles.tooltipBox}>
                              <strong style={{ display: "block", marginBottom: "0.25rem", color: "#c084fc" }}>🤖 Gemini 평가 의견</strong>
                              {sub.evaluationReason || "평가 의견 정보가 없습니다."}
                            </div>
                          </div>
                        )}
                      </div>
                       <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", whiteSpace: "nowrap", flexShrink: 0 }} suppressHydrationWarning>
                        {new Date(sub.createdAt).toLocaleDateString("ko-KR", {
                          timeZone: "Asia/Seoul",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit"
                        })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Leaderboard */}
        <aside className={styles.leaderboardSection}>
          <h2 style={{ fontSize: "1.25rem", borderBottom: "1px solid var(--border-color)", paddingBottom: "0.75rem" }}>
            🏆 실시간 리더보드
          </h2>
          <ol className={styles.leaderboardList}>
            {leaderboardSubmissions.slice(0, 10).map((sub, idx) => {
              const rankClass = 
                idx === 0 
                  ? styles.rank1 
                  : idx === 1 
                  ? styles.rank2 
                  : idx === 2 
                  ? styles.rank3 
                  : styles.rankOther;

              return (
                <li key={sub.id} className={styles.leaderboardItem}>
                  <div className={styles.rankInfo}>
                    <span className={`${styles.rankBadge} ${rankClass}`}>
                      {idx + 1}
                    </span>
                    <div className={styles.rankProject}>
                      <span className={styles.rankTitle}>{sub.title}</span>
                      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                        <span className={styles.rankAuthor}>{sub.user.name || "참석자"}</span>
                        {sub.score !== undefined && sub.score !== null && (
                          <span className={styles.tooltipWrapper} style={{ marginLeft: "0.25rem" }}>
                            <span 
                              style={{ display: "inline-flex", alignItems: "center", gap: "0.15rem", fontSize: "0.75rem", color: "#c084fc", fontWeight: "700" }}
                            >
                              <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: "11px", height: "11px" }}>
                                <path d="M12 3c0 4.97-4.03 9-9 9 4.97 0 9 4.03 9 9 0-4.97 4.03-9 9-9-4.97 0-9-4.03-9-9z" fill="url(#geminiGradLeaderboard)" />
                                <defs>
                                  <linearGradient id="geminiGradLeaderboard" x1="3" y1="12" x2="21" y2="12" gradientUnits="userSpaceOnUse">
                                    <stop stopColor="#3877ee" />
                                    <stop offset="0.5" stopColor="#8c5af4" />
                                    <stop offset="1" stopColor="#f17a5b" />
                                  </linearGradient>
                                </defs>
                              </svg>
                              <span>{sub.score.toFixed(1)}</span>
                            </span>
                            <span className={styles.tooltipBox} style={{ top: "140%", right: "0%", left: "auto", transform: "none" }}>
                              <strong style={{ display: "block", marginBottom: "0.25rem", color: "#c084fc" }}>🤖 Gemini 평가 의견</strong>
                              {sub.evaluationReason || "평가 의견 정보가 없습니다."}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span className={styles.rankVotes}>
                    👍 {sub.votes.length}
                  </span>
                </li>
              );
            })}
            {leaderboardSubmissions.length === 0 && (
              <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", textAlign: "center", padding: "1.5rem 0" }}>
                투표가 진행되면 실시간으로 리더보드가 업데이트됩니다!
              </p>
            )}
          </ol>
        </aside>

      </div>

      {/* Detail Preview Modal */}
      {viewingSubmission && (
        <div
          onClick={() => setViewingSubmission(null)}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(10, 8, 20, 0.85)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 999,
            backdropFilter: "blur(8px)",
            padding: "1rem"
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel"
            style={{
              width: "100%",
              maxWidth: "750px",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "2rem",
              position: "relative",
              border: "1px solid rgba(192, 132, 252, 0.3)",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.7)"
            }}
          >
            <button
              onClick={() => setViewingSubmission(null)}
              style={{
                position: "absolute",
                top: "1.5rem",
                right: "1.5rem",
                background: "rgba(255, 255, 255, 0.1)",
                border: "none",
                color: "#fff",
                width: "32px",
                height: "32px",
                borderRadius: "50%",
                cursor: "pointer",
                fontSize: "1.2rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              ×
            </button>

            <div style={{ display: "flex", alignItems: "center", gap: "0.8rem", marginBottom: "1rem" }}>
              <img
                src={viewingSubmission.user.image || "/default-avatar.png"}
                alt={viewingSubmission.user.name || "User"}
                style={{ width: "40px", height: "40px", borderRadius: "50%", border: "2px solid var(--accent-purple)" }}
              />
              <div>
                <h2 style={{ fontSize: "1.5rem", margin: 0, color: "#fff" }}>{viewingSubmission.title}</h2>
                <div style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>
                  제출자: <strong style={{ color: "#fff" }}>{viewingSubmission.user.name || "참석자"}</strong> • {new Date(viewingSubmission.createdAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
                </div>
              </div>
            </div>

            <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", background: "rgba(255,255,255,0.03)", padding: "0.8rem 1.2rem", borderRadius: "12px", border: "1px solid rgba(255,255,255,0.05)" }}>
              <div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>👍 득표수</div>
                <div style={{ fontSize: "1.2rem", fontWeight: "700", color: "#fff" }}>{viewingSubmission.votes?.length || 0} 표</div>
              </div>
              <div style={{ width: "1px", background: "rgba(255,255,255,0.1)" }} />
              <div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>✨ Gemini 평점</div>
                <div style={{ fontSize: "1.2rem", fontWeight: "700", color: "#c084fc" }}>
                  {viewingSubmission.score !== undefined && viewingSubmission.score !== null ? viewingSubmission.score.toFixed(1) : "N/A"} / 5.0
                </div>
              </div>
            </div>

            <div style={{ marginBottom: "1.5rem" }}>
              <h4 style={{ color: "var(--accent-purple)", marginBottom: "0.5rem", fontSize: "0.95rem" }}>📝 설명 (Description)</h4>
              <p style={{ color: "var(--text-primary)", lineHeight: "1.6", whiteSpace: "pre-wrap", background: "rgba(0,0,0,0.2)", padding: "1rem", borderRadius: "8px" }}>
                {viewingSubmission.summary}
              </p>
            </div>

            {viewingSubmission.evaluationReason && (
              <div style={{ marginBottom: "1.5rem" }}>
                <h4 style={{ color: "#38bdf8", marginBottom: "0.5rem", fontSize: "0.95rem" }}>🤖 Gemini 3.5 평가 의견</h4>
                <p style={{ color: "var(--text-secondary)", lineHeight: "1.5", fontSize: "0.9rem", background: "rgba(56, 189, 248, 0.05)", padding: "1rem", borderRadius: "8px", border: "1px solid rgba(56, 189, 248, 0.2)" }}>
                  {viewingSubmission.evaluationReason}
                </p>
              </div>
            )}

            {viewingSubmission.rawChatLog && (
              <div style={{ marginBottom: "1.5rem" }}>
                <h4 style={{ color: "#a78bfa", marginBottom: "0.5rem", fontSize: "0.95rem" }}>⚙️ Agent Designer Instructions</h4>
                <pre style={{ color: "#e2e8f0", background: "#0f172a", padding: "1rem", borderRadius: "8px", fontSize: "0.85rem", overflowX: "auto", fontFamily: "monospace", maxHeight: "250px", overflowY: "auto", border: "1px solid #334155", whiteSpace: "pre-wrap" }}>
                  {viewingSubmission.rawChatLog}
                </pre>
              </div>
            )}

            <div>
              <h4 style={{ color: "var(--accent-purple)", marginBottom: "0.8rem", fontSize: "0.95rem" }}>📸 첨부 이미지 (스크린샷)</h4>
              {(() => {
                let urls: string[] = [];
                try {
                  urls = JSON.parse(viewingSubmission.screenshots || "[]");
                } catch (e) {
                  urls = [];
                }
                if (urls.length === 0) {
                  return <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>첨부된 이미지가 없습니다.</p>;
                }
                return (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "1rem" }}>
                    {urls.map((url, idx) => (
                      <div key={idx} style={{ position: "relative", cursor: "zoom-in" }} onClick={() => setActiveImage(url)}>
                        <img
                          src={url}
                          alt={`Screenshot ${idx + 1}`}
                          style={{ width: "100%", height: "140px", objectFit: "cover", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.1)", transition: "transform 0.2s" }}
                          onMouseOver={(e) => (e.currentTarget.style.transform = "scale(1.03)")}
                          onMouseOut={(e) => (e.currentTarget.style.transform = "scale(1)")}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = 
                              "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 24 24' fill='%2364748b'><rect width='24' height='24' fill='%231e293b'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='8'>No Image</text></svg>";
                          }}
                        />
                        <div style={{ position: "absolute", bottom: "0.4rem", right: "0.4rem", background: "rgba(0,0,0,0.7)", padding: "0.2rem 0.5rem", borderRadius: "4px", fontSize: "0.75rem", color: "#fff" }}>
                          🔍 확대
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            <div style={{ marginTop: "2rem", textAlign: "right" }}>
              <button
                onClick={() => setViewingSubmission(null)}
                className={`${styles.btn} ${styles.btnPrimary}`}
                style={{ padding: "0.6rem 1.5rem" }}
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Image Modal */}
      {activeImage && (
        <div
          onClick={() => setActiveImage(null)}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(10, 8, 20, 0.9)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000,
            backdropFilter: "blur(8px)",
            cursor: "zoom-out",
            animation: "slideUp 0.2s ease"
          }}
        >
          <div style={{ position: "relative", maxWidth: "90%", maxHeight: "90%" }}>
            <img
              src={activeImage}
              alt="Screenshot full size"
              style={{
                maxWidth: "100%",
                maxHeight: "90vh",
                borderRadius: "12px",
                boxShadow: "0 20px 50px rgba(0, 0, 0, 0.5)",
                border: "1px solid rgba(255, 255, 255, 0.1)"
              }}
            />
            <button
              onClick={() => setActiveImage(null)}
              style={{
                position: "absolute",
                top: "-40px",
                right: "0",
                background: "none",
                border: "none",
                color: "#fff",
                fontSize: "0.95rem",
                fontWeight: "600",
                cursor: "pointer"
              }}
            >
              Close ×
            </button>
          </div>
        </div>
      )}

      {/* Edit Submission Modal */}
      {editingSubmission && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(10, 8, 20, 0.8)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000,
            backdropFilter: "blur(12px)",
            padding: "1.5rem",
          }}
        >
          <div
            className="glass-panel"
            style={{
              width: "100%",
              maxWidth: "600px",
              padding: "2rem",
              background: "var(--bg-secondary)",
              maxHeight: "90vh",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "1.5rem",
              animation: "slideUp 0.3s ease",
            }}
          >
            <h3 style={{ fontSize: "1.5rem", borderBottom: "1px solid var(--border-color)", paddingBottom: "0.75rem" }}>
              🛠️ 결과물 수정
            </h3>

            {editError && (
              <div
                style={{
                  color: "var(--accent-error)",
                  fontSize: "0.9rem",
                  padding: "0.75rem",
                  background: "rgba(244, 63, 94, 0.1)",
                  border: "1px solid rgba(244, 63, 94, 0.2)",
                  borderRadius: "8px",
                }}
              >
                ⚠️ {editError}
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <label style={{ fontSize: "0.9rem", fontWeight: "600", color: "var(--text-primary)" }}>
                프로젝트 결과물 이름
              </label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                style={{
                  background: "rgba(255, 255, 255, 0.03)",
                  border: "1px solid var(--border-color)",
                  borderRadius: "8px",
                  padding: "0.75rem",
                  color: "var(--text-primary)",
                  outline: "none",
                }}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <label style={{ fontSize: "0.9rem", fontWeight: "600", color: "var(--text-primary)" }}>
                프로젝트 요약 설명
              </label>
              <textarea
                value={editSummary}
                onChange={(e) => setEditSummary(e.target.value)}
                rows={5}
                style={{
                  background: "rgba(255, 255, 255, 0.03)",
                  border: "1px solid var(--border-color)",
                  borderRadius: "8px",
                  padding: "0.75rem",
                  color: "var(--text-primary)",
                  outline: "none",
                  resize: "vertical",
                  lineHeight: "1.5",
                  fontSize: "0.9rem",
                }}
              />
            </div>

            {/* Screenshots section */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <label style={{ fontSize: "0.9rem", fontWeight: "600", color: "var(--text-primary)" }}>
                등록된 스크린샷 ({editScreenshots.length + newScreenshots.length}/3)
              </label>
              
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginBottom: "0.5rem" }}>
                {/* Existing Screenshots */}
                {editScreenshots.map((url, idx) => (
                  <div key={`exist-${idx}`} style={{ position: "relative", width: "80px", height: "80px" }}>
                    <img
                      src={url}
                      alt="Existing screenshot"
                      style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "8px", border: "1px solid var(--border-color)" }}
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveExistingScreenshot(url)}
                      style={{
                        position: "absolute",
                        top: "-5px",
                        right: "-5px",
                        background: "var(--accent-error)",
                        color: "#fff",
                        border: "none",
                        width: "18px",
                        height: "18px",
                        borderRadius: "50%",
                        fontSize: "0.75rem",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                      title="제거"
                    >
                      ×
                    </button>
                  </div>
                ))}

                {/* New uploaded screenshots previews */}
                {newPreviews.map((url, idx) => (
                  <div key={`new-${idx}`} style={{ position: "relative", width: "80px", height: "80px" }}>
                    <img
                      src={url}
                      alt="New screenshot preview"
                      style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "8px", border: "1px solid var(--accent-purple)" }}
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveNewScreenshot(idx)}
                      style={{
                        position: "absolute",
                        top: "-5px",
                        right: "-5px",
                        background: "var(--accent-error)",
                        color: "#fff",
                        border: "none",
                        width: "18px",
                        height: "18px",
                        borderRadius: "50%",
                        fontSize: "0.75rem",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                      title="제거"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              {/* Upload Input trigger */}
              {editScreenshots.length + newScreenshots.length < 3 && (
                <div
                  style={{
                    border: "1px dashed var(--border-color)",
                    borderRadius: "8px",
                    padding: "1rem",
                    textAlign: "center",
                    position: "relative",
                    background: "rgba(255, 255, 255, 0.01)",
                  }}
                >
                  <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                    📸 추가 스크린샷 선택 (최대 5MB)
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/png, image/jpeg, image/jpg, image/webp"
                    onChange={handleEditFileChange}
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      height: "100%",
                      opacity: 0,
                      cursor: "pointer",
                    }}
                  />
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "1rem", borderTop: "1px solid var(--border-color)", paddingTop: "1rem", marginTop: "1rem" }}>
              <button
                type="button"
                onClick={() => setEditingSubmission(null)}
                className={`${styles.btn} ${styles.btnSecondary}`}
                style={{ padding: "0.5rem 1.2rem", height: "38px" }}
                disabled={isSavingEdit}
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className={`${styles.btn} ${styles.btnPrimary}`}
                style={{ padding: "0.5rem 1.2rem", height: "38px" }}
                disabled={isSavingEdit}
              >
                {isSavingEdit ? "저장 중..." : "저장"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
