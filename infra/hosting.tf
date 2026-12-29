# Amplify Hosting for the built UI. No repository is connected: scripts/deploy-web.mjs
# uploads web/dist. Locally the app exists but Vite serves the UI.
locals {
  # Not the app's default_domain: on the emulator that is not a valid CORS origin.
  web_url = "https://${aws_amplify_branch.main.branch_name}.${aws_amplify_app.web.id}.amplifyapp.com"
}

resource "aws_amplify_app" "web" {
  name     = var.name
  platform = "WEB"
}

resource "aws_amplify_branch" "main" {
  app_id      = aws_amplify_app.web.id
  branch_name = "main"
  stage       = "PRODUCTION"
}

output "amplify_app_id" {
  value = aws_amplify_app.web.id
}

output "web_url" {
  value = local.web_url
}
