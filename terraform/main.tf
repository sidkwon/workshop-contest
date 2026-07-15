# 1. Enable Required GCP APIs
resource "google_project_service" "services" {
  for_each = toset([
    "run.googleapis.com",
    "firestore.googleapis.com",
    "storage.googleapis.com",
    "cloudbuild.googleapis.com",
    "artifactregistry.googleapis.com",
    "iam.googleapis.com",
    "aiplatform.googleapis.com",
    "containeranalysis.googleapis.com",
    "serviceusage.googleapis.com"
  ])

  project            = var.project_id
  service            = each.key
  disable_on_destroy = false
}

# 2. Dedicated Service Account for Cloud Run
resource "google_service_account" "app_sa" {
  account_id   = "${var.app_name}-sa"
  display_name = "Workshop Contest Dedicated Service Account"
  project      = var.project_id

  depends_on = [google_project_service.services]
}

# 3. IAM Role Bindings for Service Account
resource "google_project_iam_member" "datastore_user" {
  project = var.project_id
  role    = "roles/datastore.user"
  member  = "serviceAccount:${google_service_account.app_sa.email}"
}

resource "google_project_iam_member" "storage_admin" {
  project = var.project_id
  role    = "roles/storage.objectAdmin"
  member  = "serviceAccount:${google_service_account.app_sa.email}"
}

resource "google_project_iam_member" "aiplatform_user" {
  project = var.project_id
  role    = "roles/aiplatform.user"
  member  = "serviceAccount:${google_service_account.app_sa.email}"
}

# 4. Google Cloud Storage Bucket for Screenshots Upload
resource "google_storage_bucket" "screenshots_bucket" {
  name                        = "${var.app_name}-uploads-${var.project_id}"
  location                    = upper(var.region)
  project                     = var.project_id
  force_destroy               = false
  uniform_bucket_level_access = true

  cors {
    origin          = ["*"]
    method          = ["GET", "HEAD", "PUT", "POST", "DELETE"]
    response_header = ["*"]
    max_age_seconds = 3600
  }

  depends_on = [google_project_service.services]
}

# Grant Public Read access to objects in GCS Bucket
resource "google_storage_bucket_iam_member" "public_read" {
  bucket = google_storage_bucket.screenshots_bucket.name
  role   = "roles/storage.objectViewer"
  member = "allUsers"
}

# 5. Firestore Database (Native Mode)
resource "google_firestore_database" "database" {
  project     = var.project_id
  name        = "(default)"
  location_id = "us-central1"
  type        = "FIRESTORE_NATIVE"

  concurrency_mode            = "PESSIMISTIC"
  app_engine_integration_mode = "DISABLED"

  depends_on = [google_project_service.services]
}

# 6. Cloud Run Service (v2 API)
resource "google_cloud_run_v2_service" "app" {
  name     = var.app_name
  location = var.region
  project  = var.project_id
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.app_sa.email

    containers {
      image = var.container_image

      resources {
        limits = {
          cpu    = "1000m"
          memory = "512Mi"
        }
      }

      env {
        name  = "GOOGLE_CLOUD_PROJECT"
        value = var.project_id
      }
      env {
        name  = "GCS_BUCKET_NAME"
        value = google_storage_bucket.screenshots_bucket.name
      }
      env {
        name  = "NEXTAUTH_SECRET"
        value = var.nextauth_secret
      }
      env {
        name  = "NEXTAUTH_URL"
        value = var.nextauth_url != "" ? var.nextauth_url : "https://${var.app_name}-${var.project_id}.${var.region}.run.app"
      }
      env {
        name  = "GOOGLE_CLIENT_ID"
        value = var.google_client_id
      }
      env {
        name  = "GOOGLE_CLIENT_SECRET"
        value = var.google_client_secret
      }
      env {
        name  = "GEMINI_API_KEY"
        value = var.gemini_api_key
      }
      env {
        name  = "ALLOWED_DOMAINS"
        value = var.allowed_domains
      }
    }
  }

  depends_on = [
    google_project_service.services,
    google_project_iam_member.datastore_user,
    google_project_iam_member.storage_admin
  ]

  lifecycle {
    ignore_changes = [
      template[0].containers[0].image # Allow image deployments outside terraform via gcloud run deploy
    ]
  }
}

# 7. Unauthenticated Public Access to Cloud Run Service
resource "google_cloud_run_v2_service_iam_member" "public_invoker" {
  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.app.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}
