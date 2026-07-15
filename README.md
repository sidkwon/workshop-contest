# 🚀 Gemini Enterprise 워크샵 결과물 공유 및 콘테스트 플랫폼

[![GitHub Repository](https://img.shields.io/badge/GitHub-sidkwon%2Fworkshop--contest-181717?logo=github)](https://github.com/sidkwon/workshop-contest)
[![Cloud Run Live Web App](https://img.shields.io/badge/Cloud%20Run-Live%20Demo-4285F4?logo=googlecloud)](https://workshop-contest-167895278235.asia-northeast3.run.app/)

Gemini Enterprise를 활용하여 제작한 참가자들의 에이전트 결과물을 등록·공유하고, **Gemini 3.5 Flash**의 실시간 AI 자동 요약 및 멀티모달 4대 기준 평가 피드백과 참가자 투표 기반의 **실시간 리더보드**를 제공하는 웹 애플리케이션입니다.

---

## 🔗 저장소 및 라이브 링크

- **GitHub Repository**: [https://github.com/sidkwon/workshop-contest](https://github.com/sidkwon/workshop-contest)
- **Cloud Run 배포 웹사이트**: [https://workshop-contest-167895278235.asia-northeast3.run.app/](https://workshop-contest-167895278235.asia-northeast3.run.app/)

---

## 📸 주요 화면 미리보기

| 메인 갤러리 카드 및 실시간 리더보드 | 상세 정보 모달 및 Gemini AI 3.5 평가 의견 |
| :---: | :---: |
| ![메인 갤러리 및 리더보드](public/screenshots/dashboard.jpg) | ![상세 정보 모달](public/screenshots/modal.jpg) |

---

## 🎨 주요 기능

1. **에이전트 결과물 등록 및 AI 자동 요약 (Gemini 3.5 Flash)**
   - Agent Designer Name, Description, Instructions, 스크린샷 이미지(최대 3개) 등록
   - Gemini 3.5 Flash가 지시문(Instructions)을 분석하여 200자 이내의 한글 자동 요약 및 핵심 해시태그 3개 생성

2. **멀티모달 4대 기준 평가 피드백**
   - 제출된 프롬프트 지시문 및 스크린샷 이미지를 Gemini 3.5 Flash가 종합 평가
   - **평가 항목**: ① 창의성 ② 의도 부합성(Prompt Alignment) ③ UI/UX ④ 의도 구현 (5.0 만점)
   - 갤러리 카드 및 리더보드의 점수 툴팁을 통한 AI 평가 사유(Reasoning) 실시간 조회

3. **실시간 리더보드 및 투표 시스템**
   - 참가자당 최대 3표 투표 가능 (본인 등록 결과물 투표 불가)
   - Thumbs-up(👍) 득표수 기준 내림차순 실시간 리더보드 렌더링 (10초 주기 자동 동기화)

4. **해시태그 필터링 및 관리자 결과 리포트**
   - 해시태그 원클릭 필터링 기능 제공
   - 관리자 전용 엑셀 호환 CSV 내보내기 기능 (`/admin/report`)

---

## 🛠️ 기술 스택

- **Frontend / Backend**: Next.js 16 (App Router, React 19, TypeScript)
- **Database**: Google Cloud Firestore (Native Mode: `users`, `submissions`, `votes` 컬렉션) & Google Cloud Storage
- **Authentication**: NextAuth.js (Google OAuth 2.0 & Domain Authorization)
- **AI Engine**: `@google/genai` (Gemini 3.5 Flash Model - API 키 또는 GCP IAM 인증 활용)
- **Styling**: Modern Glassmorphic CSS Modules (Dark Mode UI)
- **Infrastructure & IaC**: Google Cloud Run, Docker Container, HashiCorp Terraform

---

## 🔑 환경 변수 설정 (Environment Variables)

보안 강화를 위해 모든 API 키, Client Secret 및 Google Cloud Project ID는 환경 변수로 관리됩니다.

### `.env` (로컬 개발 환경용 예시)
```env
# Google Cloud & Database 설정
GOOGLE_CLOUD_PROJECT="YOUR_GCP_PROJECT_ID"
DATABASE_URL="file:./dev.db"

# NextAuth 인증 설정
NEXTAUTH_URL="http://127.0.0.1:3000"
NEXTAUTH_SECRET="YOUR_NEXTAUTH_SECRET_KEY"

# Google OAuth 2.0 클라이언트
GOOGLE_CLIENT_ID="YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="YOUR_GOOGLE_CLIENT_SECRET"

# Gemini API 연동 키 (선택: GCP IAM 인증 사용 시 빈 값 설정 가능)
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

# 허용 이메일 도메인 (쉼표 구분 또는 '*' 입력 시 전체 허용)
ALLOWED_DOMAINS="*"
```

### 📋 주요 환경 변수 상세 설명

| 환경 변수명 | 사용 위치 & 상세 역할 |
| :--- | :--- |
| **`NEXTAUTH_SECRET`** | **NextAuth.js 내부 JWT/세션 쿠키 위조 방지용 암호화 키**<br>로그인한 사용자의 브라우저 쿠키를 무단 위조하지 못하도록 암호화 및 복호화 시 사용하는 내부 비밀키입니다. (개발자가 임의의 무작위 문자열로 설정) |
| **`NEXTAUTH_URL`** | **앱이 호스팅된 기본 Web URL**<br>구글 OAuth 2.0 인증 성공 후 사용자를 되돌려 보낼 콜백 주소(`https://.../api/auth/callback/google`) 생성을 위한 기준 URL입니다. |
| **`GOOGLE_CLIENT_ID`** | **Google OAuth 2.0 서비스 공개 ID** (`src/lib/auth.ts`) <br>Google Cloud Console에서 발급받은 클라이언트 공개 ID로, 사용자 구글 로그인 창 호출 시 요청 주체를 식별합니다. |
| **`GOOGLE_CLIENT_SECRET`** | **Google OAuth 2.0 서비스 보안 비밀키** (`src/lib/auth.ts`) <br>구글 인증 서버와 우리 애플리케이션 서버 간 인증 토큰을 교환할 때 사용하는 전용 서명키입니다. |
| **`GEMINI_API_KEY`** | **Gemini 3.5 Flash AI SDK 연동 키** (`src/lib/gemini.ts`) <br>1. Agent 지시문의 한글 200자 자동 요약 및 해시태그 3개 자동 추천<br>2. 프롬프트 및 첨부 스크린샷 이미지 멀티모달 4대 기준 평가(0.0~5.0점) 및 상세 이유 생성<br>*(선택 사항: GCP Cloud Run IAM 인증을 사용하는 경우 빈 값 설정 가능)* |
| **`ALLOWED_DOMAINS`** | **로그인 허용 이메일 도메인 필터** (`src/lib/auth.ts`) <br>특정 조직/회사 계정만 접속할 수 있도록 제한합니다. (예: `google.com` 지정 시 해당 도메인 이메일만 허용하며, `*` 지정 시 모든 이메일 도메인의 로그인 허용) |
| **`GOOGLE_CLOUD_PROJECT`** | **Google Cloud Firestore 데이터베이스 프로젝트 ID** (`src/lib/db.ts`) <br>제출물, 사용자, 투표 데이터를 완전 관리형 서버리스 문서 DB인 Firestore Native Mode에 저장하고 관리하는 프로젝트를 지정합니다. |

---

## 🚀 로컬 개발 가이드 (Local Development)

### 1. 의존성 패키지 설치
```bash
npm install
```

### 2. 개발 서버 실행
```bash
npm run dev
```
브라우저에서 `http://127.0.0.1:3000` 주소로 접속합니다.

---

## ☁️ Google Cloud Platform (Cloud Run) 배포 가이드

Google Cloud Run 컨테이너 환경으로 배포하는 전체 절차 및 필요 IAM 권한 설정 안내입니다.

---

### 🔌 필수 활성화 GCP API 목록 (Required GCP Services)

애플리케이션 운영, 컨테이너 빌드, AI 모델 연동 및 보안 관리를 위해 **아래 9개 GCP API가 프로젝트에 활성화**되어 있어야 합니다:

| GCP API Service | 서비스명 | 필요 목적 및 역할 |
| :--- | :--- | :--- |
| **`run.googleapis.com`** | Cloud Run API | Next.js 웹 애플리케이션 서비스 인프라 호스팅 |
| **`firestore.googleapis.com`** | Cloud Firestore API | 결과물, 유저, 투표 데이터(Native Mode 컬렉션) 저장 및 조회 |
| **`storage.googleapis.com`** | Cloud Storage API | 제출물 스크린샷 이미지 저장 및 웹 렌더링 호스팅 |
| **`cloudbuild.googleapis.com`** | Cloud Build API | `gcloud run deploy --source .` 명령 시 소스코드 자동 컨테이너 빌드 |
| **`artifactregistry.googleapis.com`** | Artifact Registry API | 빌드된 Docker 이미지 및 아티팩트 저장소 관리 |
| **`iam.googleapis.com`** | IAM API | 전용 서비스 계정 및 역할 바인딩 관리 |
| **`aiplatform.googleapis.com`** | Vertex AI API | Gemini 3.5 Flash 모델 호출 (한글 자동 요약 & 멀티모달 4대 평가) |
| **`containeranalysis.googleapis.com`** | Container Analysis API | Cloud Build 빌드 이미지 서명 및 검증 |
| **`serviceusage.googleapis.com`** | Service Usage API | 서비스 계정의 프로젝트 내 API 리소스 이용 권한 활성화 및 제어 |

```bash
# 필수 GCP API 일괄 활성화 명령어
gcloud services enable \
  run.googleapis.com \
  firestore.googleapis.com \
  storage.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  iam.googleapis.com \
  aiplatform.googleapis.com \
  containeranalysis.googleapis.com \
  serviceusage.googleapis.com \
  --project YOUR_GCP_PROJECT_ID
```

---

### 🛡️ IAM 권한 및 서비스 계정 (Service Account) 설정

안전하고 원활한 서비스를 위해 **배포 수행자(개발자 계정)** 및 **Cloud Run 런타임 서비스 계정**에 각각 필요한 권한을 할당해야 합니다.

#### 1. 배포 수행자 (개발자 / CI 계정) 필요 권한
Cloud Run 배포, Firestore DB 준비, GCS 버킷 생성을 수행하는 사용자에게 다음 IAM 역할(Role)이 할당되어 있어야 합니다:
- **Cloud Run 관리자 (`roles/run.admin`)**: Cloud Run 서비스 배포 및 업데이트 권한
- **Storage 관리자 (`roles/storage.admin`)**: 업로드용 GCS 버킷 생성 및 권한 설정
- **Cloud Datastore 소유자/사용자 (`roles/datastore.owner` 또는 `roles/datastore.user`)**: Firestore 데이터베이스 생성 및 데이터 스키마 읽기/쓰기 권한
- **서비스 계정 사용자 (`roles/iam.serviceAccountUser`)**: Cloud Run 서비스에 런타임 서비스 계정을 할당할 수 있는 권한
- **Cloud Build 편집자 (`roles/cloudbuild.builds.editor`)**: 소스코드 자동 컨테이너 빌드 권한

#### 2. Cloud Run 전용 런타임 서비스 계정 (Dedicated Service Account) 생성 및 권한 부여
보안 최소 권한 원칙(Principle of Least Privilege)을 준수하기 위해 기본 Compute 서비스 계정 대신 **전용 서비스 계정(Dedicated Service Account)**을 생성하여 사용하는 것을 권장합니다.

| 대상 GCP 서비스 | 부여할 IAM 역할 (Role) | 역할 설명 |
| :--- | :--- | :--- |
| **Firestore Database** | **`roles/datastore.user`** (Cloud Datastore 사용자) | 결과물(`submissions`), 사용자(`users`), 투표(`votes`) 컬렉션 문서 읽기/쓰기 |
| **Google Cloud Storage** | **`roles/storage.objectAdmin`** (Storage 개체 관리자) | GCS 버킷 내 스크린샷 이미지 파일 생성/조회/삭제 |
| **Vertex AI (Gemini API)** | **`roles/aiplatform.user`** (Vertex AI 사용자) | Gemini 3.5 모델 호출 및 자동 요약, 멀티모달 평가 수행 |

```bash
# 1. 환경 변수 설정
PROJECT_ID="YOUR_GCP_PROJECT_ID"
SA_NAME="workshop-contest-sa"
SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

# 2. Cloud Run 전용 서비스 계정 생성
gcloud iam service-accounts create $SA_NAME \
  --display-name="Workshop Contest Cloud Run Service Account"

# 3. Firestore 접근 권한 부여
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/datastore.user"

# 4. Cloud Storage 개체 관리 권한 부여
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/storage.objectAdmin"

# 5. Vertex AI (Gemini 3.5) 모델 호출 권한 부여
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/aiplatform.user"
```

---

### 1. GCP CLI 인증 및 프로젝트 설정
```bash
# GCP 로그인 및 프로젝트 설정
gcloud auth login
gcloud config set project YOUR_GCP_PROJECT_ID
```

### 2. Cloud Run 배포용 `env.yaml` 작성
프로젝트 루트에 배포용 `env.yaml` 파일(`env.yaml.example` 참고)을 작성합니다:
```yaml
NEXTAUTH_SECRET: "YOUR_NEXTAUTH_SECRET_KEY"
NEXTAUTH_URL: "https://workshop-contest-167895278235.asia-northeast3.run.app"
GOOGLE_CLIENT_ID: "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET: "YOUR_GOOGLE_CLIENT_SECRET"
GEMINI_API_KEY: "YOUR_GEMINI_API_KEY"
ALLOWED_DOMAINS: "google.com"
GOOGLE_CLOUD_PROJECT: "YOUR_GCP_PROJECT_ID"
```

### 3. Docker Container 빌드 및 Cloud Run 서비스 배포

```bash
# gcloud run deploy (전용 Service Account 지정 배포)
gcloud run deploy workshop-contest \
  --source . \
  --region asia-northeast3 \
  --allow-unauthenticated \
  --service-account "workshop-contest-sa@YOUR_GCP_PROJECT_ID.iam.gserviceaccount.com" \
  --env-vars-file env.yaml
```

---

## 🏗️ Terraform을 이용한 인프라 프로비저닝 가이드 (IaC)

수동 인프라 생성 대신 Terraform을 사용하여 **GCP API 활성화, 전용 서비스 계정(SA), IAM 역할 바인딩, GCS 버킷, Firestore DB, Cloud Run 서비스**를 자동 프로비저닝할 수 있습니다.

### 📁 Terraform 폴더 구조
```text
terraform/
├── provider.tf             # Terraform 및 GCP Provider 설정
├── variables.tf            # 입력 변수 정의 (Project ID, Credentials 등)
├── main.tf                 # GCP 리소스 (API, SA, IAM, GCS, Firestore, Cloud Run)
├── outputs.tf              # 생성된 인프라 출력값 (Cloud Run URL, GCS Bucket명 등)
└── terraform.tfvars.example # 변수 설정 예시 템플릿
```

### 1. Terraform 변수 설정 파일 작성 (`terraform.tfvars`)
`terraform/terraform.tfvars.example` 파일을 참고하여 `terraform/terraform.tfvars` 파일을 생성하고 실제 값을 작성합니다:

```hcl
project_id           = "YOUR_GCP_PROJECT_ID"
region               = "asia-northeast3"
app_name             = "workshop-contest"

# Application Credentials & Environment Variables
nextauth_secret      = "YOUR_NEXTAUTH_SECRET_KEY"
nextauth_url         = "https://workshop-contest-167895278235.asia-northeast3.run.app"
google_client_id     = "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com"
google_client_secret  = "YOUR_GOOGLE_CLIENT_SECRET"
gemini_api_key       = "YOUR_GEMINI_API_KEY"
allowed_domains      = "google.com"
```

### 2. Terraform 초기화 및 프로비저닝 실행
```bash
# 1. terraform 디렉토리로 이동
cd terraform

# 2. 프로바이더 다운로드 및 초기화
terraform init

# 3. 변경 사항 계획 확인
terraform plan

# 4. 리소스 실제 생성
terraform apply
```

### 3. 소스코드 빌드 및 Cloud Run 업데이트
Terraform으로 인프라 생성이 완료된 후, 로컬 소스코드를 Cloud Run에 빌드 및 배포하려면 아래 명령어 하나만 실행하면 됩니다:

```bash
# 루트 디렉토리로 이동 후 소스 배포
cd ..
gcloud run deploy workshop-contest \
  --source . \
  --region asia-northeast3 \
  --allow-unauthenticated \
  --service-account "workshop-contest-sa@YOUR_GCP_PROJECT_ID.iam.gserviceaccount.com" \
  --env-vars-file env.yaml
```
