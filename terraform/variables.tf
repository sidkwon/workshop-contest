variable "project_id" {
  type        = string
  description = "Google Cloud Project ID"
}

variable "region" {
  type        = string
  description = "GCP Region for Cloud Run & GCS Bucket"
  default     = "asia-northeast3"
}

variable "app_name" {
  type        = string
  description = "Application Name prefix"
  default     = "workshop-contest"
}

variable "container_image" {
  type        = string
  description = "Container image URL (e.g. gcr.io/PROJECT_ID/workshop-contest:latest or asia-northeast3-docker.pkg.dev/...)"
  default     = "us-docker.pkg.dev/cloudrun/container/hello" # Official GCP Cloud Run hello web server image
}

# Environment Variables for Application
variable "nextauth_secret" {
  type        = string
  description = "Secret key for NextAuth.js session encryption"
  sensitive   = true
}

variable "nextauth_url" {
  type        = string
  description = "Full web application URL for NextAuth callbacks"
  default     = ""
}

variable "google_client_id" {
  type        = string
  description = "Google OAuth 2.0 Client ID"
}

variable "google_client_secret" {
  type        = string
  description = "Google OAuth 2.0 Client Secret"
  sensitive   = true
}

variable "gemini_api_key" {
  type        = string
  description = "API Key for Gemini 3.5 Flash Model"
  sensitive   = true
}

variable "allowed_domains" {
  type        = string
  description = "Allowed email domains for login (comma-separated)"
  default     = "google.com"
}
