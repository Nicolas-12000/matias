# SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
# Copyright (c) 2026 Nicolás Alejandro García Pasmiño

terraform {
  required_version = "~> 1.17"
  # Estado en HCP Terraform (gratis): la organización y el espacio llegan por TF_CLOUD_ORGANIZATION y TF_WORKSPACE.
  cloud {}
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.75"
    }
  }
}

provider "aws" {
  region              = var.region
  allowed_account_ids = [var.account_id]
  default_tags {
    tags = { project = "matias" }
  }
}

variable "region" {
  type    = string
  default = "us-east-1"
}

variable "account_id" {
  type        = string
  description = "The only account where this may run."
}

variable "owner_email" {
  type        = string
  sensitive   = true
  description = "Address of the project owner."
}

variable "allow_destroy" {
  type        = bool
  default     = false
  description = "Only infra/scripts/destroy.sh sets it: turns deletion protection off."
}
