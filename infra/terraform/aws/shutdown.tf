# SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
# Copyright (c) 2026 Nicolás Alejandro García Pasmiño

# Los apagados que cuidan los USD 0,00 (ADR-002, ADR-015). El guardián de cada hora vive en jobs.tf.

# Todo lo que llega a este tema apaga la API.
# Sin llave propia: cuesta 1 USD al mes y por aquí solo pasan alertas de consumo. Aprobado por el dueño, 2026-12-25; revisar 2027-12.
#trivy:ignore:AWS-0095
resource "aws_sns_topic" "shutdown" {
  name = "matias-shutdown"
}

# Lo que el dueño debe saber, por correo. Misma excepción que el de apagado.
#trivy:ignore:AWS-0095
resource "aws_sns_topic" "owner" {
  name = "matias-owner"
}

resource "aws_sns_topic_subscription" "owner" {
  topic_arn = aws_sns_topic.owner.arn
  protocol  = "email"
  endpoint  = var.owner_email
}

data "aws_iam_policy_document" "alerts" {
  for_each = { shutdown = aws_sns_topic.shutdown.arn, owner = aws_sns_topic.owner.arn }
  statement {
    actions   = ["sns:Publish"]
    resources = [each.value]
    principals {
      type        = "Service"
      identifiers = ["cloudwatch.amazonaws.com", "budgets.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [var.account_id]
    }
  }
}

resource "aws_sns_topic_policy" "alerts" {
  for_each = data.aws_iam_policy_document.alerts
  arn      = each.key == "owner" ? aws_sns_topic.owner.arn : aws_sns_topic.shutdown.arn
  policy   = each.value.json
}

resource "aws_sns_topic_subscription" "shutdown" {
  topic_arn = aws_sns_topic.shutdown.arn
  protocol  = "lambda"
  endpoint  = aws_lambda_function.jobs.arn
}

resource "aws_lambda_permission" "shutdown" {
  statement_id  = "shutdown-topic"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.jobs.function_name
  principal     = "sns.amazonaws.com"
  source_arn    = aws_sns_topic.shutdown.arn
}

# El uso normal no llega a 5 por minuto (AGENTS.md §10.5). Nunca prende sola.
resource "aws_cloudwatch_metric_alarm" "burst" {
  alarm_name          = "matias-api-burst"
  alarm_description   = "Turns the API off. It never turns it on again by itself."
  namespace           = "AWS/Lambda"
  metric_name         = "Invocations"
  dimensions          = { FunctionName = aws_lambda_function.api.function_name }
  statistic           = "Sum"
  period              = 60
  evaluation_periods  = 1
  threshold           = 2000
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.shutdown.arn, aws_sns_topic.owner.arn]
}

# La última red: llega con horas de retraso, pero ve cobros que nadie más mide.
resource "aws_budgets_budget" "shutdown" {
  name         = "matias-shutdown"
  budget_type  = "COST"
  limit_amount = "0.01"
  limit_unit   = "USD"
  time_unit    = "MONTHLY"
  cost_types {
    include_credit = false
    include_refund = false
  }
  notification {
    comparison_operator       = "GREATER_THAN"
    threshold                 = 100
    threshold_type            = "PERCENTAGE"
    notification_type         = "ACTUAL"
    subscriber_sns_topic_arns = [aws_sns_topic.shutdown.arn]
  }
  depends_on = [aws_sns_topic_policy.alerts]
}
