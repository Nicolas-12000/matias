# SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
# Copyright (c) 2026 Nicolás Alejandro García Pasmiño

# Una sola región: la multirregión se cobra (ADR-002).
resource "aws_dsql_cluster" "main" {
  deletion_protection_enabled = !var.allow_destroy
  force_destroy               = var.allow_destroy
  tags                        = { Name = "matias" }
}

locals {
  db_host = "${aws_dsql_cluster.main.identifier}.dsql.${var.region}.on.aws"
}

output "database_host" {
  value = local.db_host
}
