# SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
# Copyright (c) 2026 Nicolás Alejandro García Pasmiño

variable "amplify_app" {
  type        = string
  default     = ""
  description = "Name of the site in Amplify, once it exists. Empty: its use is not watched."
}

variable "amplify_environment" {
  type    = string
  default = "production"
}

resource "aws_cloudwatch_log_group" "jobs" {
  name              = "/aws/lambda/matias-jobs"
  retention_in_days = 7
}

# La llave se escribe a mano una vez: Terraform nunca la ve, ni queda en su estado.
locals {
  vapid_parameter = "/matias/vapid-private-key"
}

resource "aws_iam_role" "jobs" {
  name               = "matias-jobs"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json
}

data "aws_iam_policy_document" "jobs" {
  statement {
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.jobs.arn}:*"]
  }
  statement {
    actions   = ["dsql:DbConnect"]
    resources = [aws_dsql_cluster.main.arn]
  }
  # CloudWatch no permite acotar esta lectura por recurso.
  statement {
    actions   = ["cloudwatch:GetMetricStatistics"]
    resources = ["*"]
  }
  statement {
    actions = [
      "lambda:GetFunctionConcurrency", "lambda:PutFunctionConcurrency", "lambda:DeleteFunctionConcurrency",
      "lambda:ListTags", "lambda:TagResource", "lambda:UntagResource",
    ]
    resources = [aws_lambda_function.api.arn]
  }
  statement {
    actions   = ["sns:Publish"]
    resources = [aws_sns_topic.owner.arn]
  }
  statement {
    actions   = ["ssm:GetParameter"]
    resources = ["arn:aws:ssm:${var.region}:${var.account_id}:parameter${local.vapid_parameter}"]
  }
}

resource "aws_iam_role_policy" "jobs" {
  role   = aws_iam_role.jobs.id
  policy = data.aws_iam_policy_document.jobs.json
}

# Sin SnapStart: nadie la espera, y apagar no necesita arrancar la aplicación.
resource "aws_lambda_function" "jobs" {
  function_name    = "matias-jobs"
  role             = aws_iam_role.jobs.arn
  runtime          = "java21"
  architectures    = ["arm64"]
  handler          = "com.matias.shared.aws.JobsLambda"
  filename         = var.api_package
  source_code_hash = filebase64sha256(var.api_package)
  memory_size      = local.memory_mb
  timeout          = 60
  environment {
    variables = merge(local.app_environment, {
      MATIAS_API_FUNCTION_ARN            = aws_lambda_function.api.arn
      MATIAS_API_CONCURRENCY             = var.api_concurrency == null ? "" : tostring(var.api_concurrency)
      MATIAS_LAMBDA_GB                   = local.memory_mb / 1024
      MATIAS_DSQL_CLUSTER_ID             = aws_dsql_cluster.main.identifier
      MATIAS_OWNER_TOPIC_ARN             = aws_sns_topic.owner.arn
      MATIAS_AMPLIFY_APP                 = var.amplify_app
      MATIAS_AMPLIFY_ENVIRONMENT         = var.amplify_environment
      MATIAS_VAPID_PRIVATE_KEY_PARAMETER = local.vapid_parameter
    })
  }
  depends_on = [aws_iam_role_policy.jobs, aws_cloudwatch_log_group.jobs]
}

data "aws_iam_policy_document" "scheduler_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["scheduler.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [var.account_id]
    }
  }
}

resource "aws_iam_role" "scheduler" {
  name               = "matias-scheduler"
  assume_role_policy = data.aws_iam_policy_document.scheduler_assume.json
}

resource "aws_iam_role_policy" "scheduler" {
  role = aws_iam_role.scheduler.id
  policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = "lambda:InvokeFunction", Resource = aws_lambda_function.jobs.arn }]
  })
}

# El guardián y el aviso diario van juntos: la mitad de invocaciones que por separado.
resource "aws_scheduler_schedule" "jobs" {
  for_each = {
    hourly = { at = "cron(0 * * * ? *)", jobs = ["guardian", "daily-notifications"] }
    # 3:30 a. m. en Bogotá.
    daily = { at = "cron(30 8 * * ? *)", jobs = ["cleanup"] }
  }
  name                = "matias-${each.key}"
  schedule_expression = each.value.at
  flexible_time_window { mode = "OFF" }
  target {
    arn      = aws_lambda_function.jobs.arn
    role_arn = aws_iam_role.scheduler.arn
    input    = jsonencode({ jobs = each.value.jobs })
    # Repetir mandaría dos veces el mismo aviso.
    retry_policy { maximum_retry_attempts = 0 }
  }
}
