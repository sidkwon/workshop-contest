"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import Navigation from "@/components/Navigation";
import styles from "@/styles/register.module.css";
import btnStyles from "@/styles/components.module.css";

export default function RegisterPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [screenshots, setScreenshots] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  
  // Gemini summary state
  const [summary, setSummary] = useState("");
  const [isSummarizing, setIsSummarizing] = useState(false);
  
  // Submit state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  // Clean up object URLs on unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      previews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previews]);

  // Prevent page unload during submission
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isSubmitting) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isSubmitting]);

  // Support Screen copy & paste (Ctrl+V / Cmd+V) for screenshots
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (!e.clipboardData) return;
      const items = Array.from(e.clipboardData.items);
      const imageFiles: File[] = [];
      for (const item of items) {
        if (item.type.indexOf("image") !== -1) {
          const file = item.getAsFile();
          if (file) {
            imageFiles.push(file);
          }
        }
      }
      if (imageFiles.length > 0) {
        processFiles(imageFiles);
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [screenshots]);

  if (status === "loading") {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}>
        <p style={{ color: "var(--text-secondary)" }}>로딩 중...</p>
      </div>
    );
  }

  // Handle files selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    processFiles(Array.from(e.target.files));
  };

  const processFiles = (newFiles: File[]) => {
    setErrorMessage("");
    const combinedFiles = [...screenshots, ...newFiles].slice(0, 3); // Capped at max 3 files
    
    // Validate each file
    for (const file of newFiles) {
      if (file.size > 5 * 1024 * 1024) {
        setErrorMessage("각 스크린샷 파일 크기는 최대 5MB를 초과할 수 없습니다.");
        return;
      }
      const allowedMimes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
      if (!allowedMimes.includes(file.type)) {
        setErrorMessage("PNG, JPG, JPEG, WEBP 형식의 이미지만 업로드 가능합니다.");
        return;
      }
    }

    // Revoke old previews before setting new ones
    previews.forEach((url) => URL.revokeObjectURL(url));
    
    const newPreviews = combinedFiles.map((file) => URL.createObjectURL(file));
    setScreenshots(combinedFiles);
    setPreviews(newPreviews);
  };

  const removeFile = (index: number) => {
    const updatedFiles = screenshots.filter((_, i) => i !== index);
    
    // Revoke the specific URL preview
    URL.revokeObjectURL(previews[index]);
    const updatedPreviews = previews.filter((_, i) => i !== index);
    
    setScreenshots(updatedFiles);
    setPreviews(updatedPreviews);
  };

  // Trigger Gemini summarization API
  const handleGenerateSummary = async () => {
    if (!instructions.trim()) {
      setErrorMessage("Gemini 요약 및 다듬기를 위해 Agent Designer instructions를 입력해 주세요.");
      return;
    }

    setErrorMessage("");
    setIsSummarizing(true);
    setSummary("");

    try {
      const response = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instructions, name, description }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "요약본 생성 중 오류가 발생했습니다.");
      }

      setSummary(data.description);
      if (!name && data.title) setName(data.title);
      if (!description && data.description) setDescription(data.description);
    } catch (err: any) {
      setErrorMessage(err.message || "요약본 생성에 실패했습니다.");
    } finally {
      setIsSummarizing(false);
    }
  };

  // Submit register handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!name.trim()) {
      setErrorMessage("Agent Designer Name을 입력해 주세요 (필수 항목).");
      return;
    }

    if (!instructions.trim()) {
      setErrorMessage("Agent Designer instructions를 입력해 주세요 (필수 항목).");
      return;
    }

    if (instructions.length > 5000) {
      setErrorMessage("Instructions는 최대 5,000자까지만 입력 가능합니다.");
      return;
    }

    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("name", name);
      formData.append("description", description);
      formData.append("instructions", instructions);
      
      screenshots.forEach((file) => {
        formData.append("screenshots", file);
      });

      const response = await fetch("/api/register", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "결과물 등록 중 오류가 발생했습니다.");
      }

      // Success, route back to gallery
      router.push("/");
      router.refresh();
    } catch (err: any) {
      setErrorMessage(err.message || "결과물 등록에 실패했습니다.");
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {isSubmitting && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          background: "rgba(10, 8, 20, 0.75)",
          backdropFilter: "blur(6px)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          zIndex: 9999,
          cursor: "not-allowed"
        }}>
          <div className={styles.spinner} style={{ width: "48px", height: "48px", borderWidth: "3px", marginBottom: "1.25rem" }}></div>
          <p style={{ color: "#fff", fontWeight: "700", fontSize: "1.1rem" }}>결과물을 안전하게 등록하고 있습니다</p>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "0.5rem" }}>Gemini 3.5 Flash가 프로젝트를 평가하는 동안 잠시만 기다려 주세요 (약 5~10초 소요).</p>
        </div>
      )}
      <Navigation />
      <div className="container">
        <div className={`${styles.formWrapper} glass-panel`}>
          <h2 className={styles.title}>워크샵 결과물 등록</h2>
          <p className={styles.subtitle}>
            Gemini Enterprise 에이전트 디자이너 정보와 완성된 화면 스크린샷을 등록해 주세요.
          </p>

          <form onSubmit={handleSubmit}>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="name">
                Agent Designer Name <span style={{ color: "var(--accent-error)", fontSize: "0.8rem" }}>(Mandatory)</span>
              </label>
              <input
                id="name"
                type="text"
                placeholder="에이전트 디자이너 이름을 입력해 주세요."
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={styles.input}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="description">
                Agent Designer Description <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>(Optional)</span>
              </label>
              <textarea
                id="description"
                placeholder="에이전트에 대한 간단한 설명을 입력해 주세요. (선택 사항)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className={`${styles.input} ${styles.textarea}`}
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="instructions">
                Agent Designer instructions <span style={{ color: "var(--accent-error)", fontSize: "0.8rem" }}>(Mandatory)</span>
              </label>
              <textarea
                id="instructions"
                placeholder="에이전트에 부여한 프롬프트 및 지시문(instructions)을 붙여넣어 주세요. (최대 5,000자)"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                maxLength={5000}
                rows={6}
                className={`${styles.input} ${styles.textarea}`}
                required
              />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.5rem" }}>
                <span style={{ fontSize: "0.8rem", color: instructions.length >= 5000 ? "var(--accent-error)" : "var(--text-muted)" }}>
                  {instructions.length} / 5,000자
                </span>
                <button
                  type="button"
                  onClick={handleGenerateSummary}
                  disabled={isSummarizing || !instructions.trim()}
                  className={`${btnStyles.btn} ${btnStyles.btnSecondary}`}
                  style={{ padding: "0.5rem 1rem", fontSize: "0.85rem" }}
                >
                  {isSummarizing ? (
                    <>
                      <span className={styles.spinner}></span>
                      &nbsp;Gemini 3.5 분석 중...
                    </>
                  ) : (
                    "✨ Gemini 요약 및 다듬기"
                  )}
                </button>
              </div>
            </div>

            {/* Live Summary Preview Block */}
            {summary && (
              <div className={styles.summaryPreview}>
                <h4 className={styles.summaryTitle}>
                  🤖 Gemini 3.5 Flash가 분석한 요약
                </h4>
                <p className={styles.summaryText}>{summary}</p>
              </div>
            )}

            <div className={styles.formGroup} style={{ marginTop: "1.5rem" }}>
              <label className={styles.label}>
                Agent Designer Screenshot <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>(최대 3개)</span>
              </label>
              <div 
                className={styles.fileDropZone}
                onClick={() => fileInputRef.current?.click()}
                style={{ cursor: "pointer" }}
              >
                <span className={styles.fileZoneText}>
                  📸 이미지를 드래그하거나, 클릭하거나, 화면 캡처 후 Ctrl+V(Cmd+V)로 붙여넣기 (PNG, JPG, WEBP / 최대 5MB)
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/png, image/jpeg, image/jpg, image/webp"
                  onChange={handleFileChange}
                  style={{ display: "none" }}
                  disabled={screenshots.length >= 3}
                />
              </div>

              {/* Uploaded File Previews */}
              {previews.length > 0 && (
                <div className={styles.previewGrid}>
                  {previews.map((url, idx) => (
                    <div key={idx} className={styles.previewCard}>
                      <img
                        src={url}
                        alt={`Screenshot preview ${idx + 1}`}
                        className={styles.previewImage}
                      />
                      <button
                        type="button"
                        onClick={() => removeFile(idx)}
                        className={styles.removePreviewBtn}
                        title="제거"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {errorMessage && (
              <div
                style={{
                  color: "var(--accent-error)",
                  fontSize: "0.9rem",
                  margin: "1rem 0",
                  padding: "0.75rem",
                  background: "rgba(244, 63, 94, 0.1)",
                  border: "1px solid rgba(244, 63, 94, 0.2)",
                  borderRadius: "8px",
                }}
              >
                ⚠️ {errorMessage}
              </div>
            )}

            <div className={styles.actions}>
              <button
                type="button"
                onClick={() => router.push("/")}
                className={`${btnStyles.btn} ${btnStyles.btnSecondary}`}
                disabled={isSubmitting}
              >
                취소
              </button>
              <button
                type="submit"
                className={`${btnStyles.btn} ${btnStyles.btnPrimary}`}
                disabled={isSubmitting || isSummarizing}
              >
                {isSubmitting ? (
                  <>
                    <span className={styles.spinner}></span>
                    &nbsp;등록 중...
                  </>
                ) : (
                  "결과물 등록 완료"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
