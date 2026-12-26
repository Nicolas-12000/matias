# SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
# Copyright (c) 2026 Nicolás Alejandro García Pasmiño

variable "api_package" {
  type        = string
  description = "ZIP made by ./mvnw -Plambda package."
}

variable "min_client_version" {
  type    = string
  default = "0.0.0"
}

variable "vapid_public_key" {
  type    = string
  default = ""
}

variable "vapid_subject" {
  type        = string
  default     = ""
  description = "mailto: address for the push services."
}

locals {
  # Un usuario en vuelo por instancia: 5 a la vez y ni una más (AGENTS.md §10.1).
  api_concurrency = 5
  memory_mb       = 1024
  # Los secretos no van aquí: la llave de avisos se lee de SSM al arrancar.
  app_environment = {
    MATIAS_DB_URL               = "jdbc:aws-dsql:postgresql://${local.db_host}/postgres"
    MATIAS_DB_USER              = "matias_app"
    MATIAS_ISSUER_URI           = "https://cognito-idp.${var.region}.amazonaws.com/${aws_cognito_user_pool.people.id}"
    MATIAS_CLIENT_ID            = aws_cognito_user_pool_client.web.id
    MATIAS_COGNITO_USER_POOL_ID = aws_cognito_user_pool.people.id
    MATIAS_ALLOWED_ORIGIN       = var.site_url
    MATIAS_MIN_CLIENT_VERSION   = var.min_client_version
    MATIAS_VAPID_PUBLIC_KEY     = var.vapid_public_key
    MATIAS_VAPID_SUBJECT        = var.vapid_subject
    # Compilar menos a fondo arranca antes; las peticiones son cortas y la función vive poco.
    JAVA_TOOL_OPTIONS = "-XX:+TieredCompilation -XX:TieredStopAtLevel=1"
  }
}

data "aws_iam_policy_document" "lambda_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

# --- API ---

resource "aws_cloudwatch_log_group" "api" {
  name              = "/aws/lambda/matias-api"
  retention_in_days = 7
}

resource "aws_iam_role" "api" {
  name               = "matias-api"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json
}

data "aws_iam_policy_document" "api" {
  statement {
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.api.arn}:*"]
  }
  # DbConnect y no DbConnectAdmin: la API lee y escribe filas, nunca cambia tablas.
  statement {
    actions   = ["dsql:DbConnect"]
    resources = [aws_dsql_cluster.main.arn]
  }
}

resource "aws_iam_role_policy" "api" {
  role   = aws_iam_role.api.id
  policy = data.aws_iam_policy_document.api.json
}

resource "aws_iam_role_policy_attachment" "api_accounts" {
  role       = aws_iam_role.api.name
  policy_arn = aws_iam_policy.manage_accounts.arn
}

resource "aws_lambda_function" "api" {
  function_name                  = "matias-api"
  role                           = aws_iam_role.api.arn
  runtime                        = "java21"
  architectures                  = ["arm64"]
  handler                        = "com.matias.shared.aws.ApiLambda"
  filename                       = var.api_package
  source_code_hash               = filebase64sha256(var.api_package)
  memory_size                    = local.memory_mb
  timeout                        = 10
  reserved_concurrent_executions = local.api_concurrency
  # La Function URL apunta a la versión publicada: SnapStart solo existe ahí.
  publish = true
  snap_start { apply_on = "PublishedVersions" }
  environment { variables = local.app_environment }
  depends_on = [aws_iam_role_policy.api, aws_cloudwatch_log_group.api]

  lifecycle {
    # Las cambia el apagado de emergencia: publicar una versión no debe prender la API.
    ignore_changes = [reserved_concurrent_executions, tags, tags_all]
  }
}

resource "aws_lambda_alias" "live" {
  name             = "live"
  function_name    = aws_lambda_function.api.function_name
  function_version = aws_lambda_function.api.version
}

resource "aws_lambda_function_url" "api" {
  function_name = aws_lambda_function.api.function_name
  qualifier     = aws_lambda_alias.live.name
  # Pública a propósito: la API valida el token en cada petición (ADR-006). El CORS lo pone la API.
  authorization_type = "NONE"
  # La API no se abre a internet antes de que existan sus apagados (ADR-002).
  depends_on = [
    aws_cloudwatch_metric_alarm.burst, aws_budgets_budget.shutdown, aws_scheduler_schedule.jobs,
    aws_sns_topic_subscription.shutdown, aws_lambda_permission.shutdown,
  ]
}

resource "aws_lambda_permission" "url" {
  statement_id           = "public-url"
  action                 = "lambda:InvokeFunctionUrl"
  function_name          = aws_lambda_function.api.function_name
  qualifier              = aws_lambda_alias.live.name
  principal              = "*"
  function_url_auth_type = "NONE"
}

resource "aws_lambda_permission" "url_invoke" {
  statement_id             = "public-url-invoke"
  action                   = "lambda:InvokeFunction"
  function_name            = aws_lambda_function.api.function_name
  qualifier                = aws_lambda_alias.live.name
  principal                = "*"
  invoked_via_function_url = true
}

output "api_url" {
  value = aws_lambda_function_url.api.function_url
}

output "app_role_arn" {
  description = "Roles that sign in to the database as matias_app."
  value       = [aws_iam_role.api.arn, aws_iam_role.jobs.arn]
}
