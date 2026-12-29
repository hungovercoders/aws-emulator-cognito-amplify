# One definition for both targets: scripts/stack.mjs applies it to AWS Emulator,
# `task deploy` applies it to AWS.
terraform {
  required_version = ">= 1.9"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "6.73.0"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "2.8.1"
    }
  }
}

provider "aws" {
  region = var.region
}

variable "name" {
  type    = string
  default = "tasting-notes"
}

variable "region" {
  type    = string
  default = "us-east-1"
}

variable "issuer_host" {
  description = "Host in the `iss` claim of Cognito's tokens. Leave unset on AWS; the emulator's tokens name the emulator."
  type        = string
  default     = null
}

output "region" {
  value = var.region
}
