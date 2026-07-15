output "cloud_run_url" {
  description = "Public URL of the deployed Cloud Run service"
  value       = google_cloud_run_v2_service.app.uri
}

output "gcs_bucket_name" {
  description = "Name of the Google Cloud Storage bucket created for image uploads"
  value       = google_storage_bucket.screenshots_bucket.name
}

output "service_account_email" {
  description = "Email of the dedicated Cloud Run Service Account"
  value       = google_service_account.app_sa.email
}

output "firestore_database_name" {
  description = "Name of the Firestore database instance"
  value       = google_firestore_database.database.name
}
